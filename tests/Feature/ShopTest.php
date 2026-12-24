<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Mail\OrderStatusMail;
use App\Mail\WithdrawalReceivedMail;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\Withdrawal;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ShopTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_products_for_sale_are_listed_and_searchable_without_accents(): void
    {
        $category = Category::factory()->create();
        Product::factory()->for($category)->create(['name' => ['fr' => 'Épices Suya'], 'price_cents' => 420, 'content_amount' => 500, 'content_unit' => 'g']);
        Product::factory()->for($category)->create(['price_cents' => null]);
        Product::factory()->for($category)->create(['published' => false]);

        $this->getJson('/api/v1/products?q=epices', ['Accept-Language' => 'de'])->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Épices Suya')->assertJsonPath('data.0.unit_price_label', '8,40 €/kg');
        $this->getJson('/api/v1/products?q=%25')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/categories')->assertJsonPath('data.0.products_count', 1);
    }

    public function test_alcohol_asks_for_18_years_unless_staff_set_16(): void
    {
        $drink = Product::factory()->create(['contains_alcohol' => true]);
        $this->getJson('/api/v1/products')->assertJsonCount(1, 'data')->assertJsonPath('data.0.min_age', 18);

        $drink->update(['min_age' => 16]);
        $this->getJson('/api/v1/products')->assertJsonPath('data.0.min_age', 16);

        $drink->update(['min_age' => null]);
        $this->getJson('/api/v1/products')->assertJsonPath('data.0.min_age', 18);
    }

    public function test_texts_follow_the_language_and_fall_back_to_the_original(): void
    {
        $product = Product::factory()->create(['name' => ['fr' => 'Riz', 'de' => 'Reis'], 'description' => ['fr' => 'Bon riz'], 'allergens' => ['de' => 'Keine']]);
        $url = "/api/v1/products/{$product->slug}";

        $this->getJson($url, ['Accept-Language' => 'de'])->assertJsonPath('data.name', 'Reis')->assertJsonPath('data.description', 'Bon riz')->assertJsonPath('data.allergens', 'Keine');
        $this->getJson($url, ['Accept-Language' => 'en'])->assertJsonPath('data.name', 'Riz');
        $this->getJson($url, ['Accept-Language' => 'it'])->assertJsonPath('data.name', 'Reis');
    }

    public function test_a_withdrawal_is_confirmed_without_revealing_orders(): void
    {
        Mail::fake();
        $order = Order::factory()->create();
        $data = ['name' => 'Awa', 'email' => $order->email, 'order_number' => $order->number, 'comment' => 'Alles'];

        $known = $this->postJson('/api/v1/withdrawals', $data)->assertCreated();
        $unknown = $this->postJson('/api/v1/withdrawals', [...$data, 'order_number' => 'AM-UNKNOWN'])->assertCreated();

        $this->assertSame(array_keys($known->json('data')), array_keys($unknown->json('data')));
        $this->assertSame([$order->id, null], Withdrawal::orderBy('id')->pluck('order_id')->all());
        Mail::assertQueued(WithdrawalReceivedMail::class, 2);
    }

    public function test_emails_render_in_every_language(): void
    {
        $order = Order::factory()->create();
        $order->items()->create(['name' => 'Reis', 'quantity' => 1, 'unit_price_cents' => 1000, 'weight_g' => 500]);

        foreach (config('shop.locales') as $locale) {
            foreach (['received', 'ready', 'on_the_way', 'delivered', 'delivery_failed', 'cancelled'] as $status) {
                $mail = (new OrderStatusMail($order, OrderStatus::from($status)))->locale($locale);
                $mail->assertDontSeeInHtml('mail.')->assertSeeInHtml($order->number);
            }

            $withdrawal = Withdrawal::create(['name' => 'Awa', 'email' => 'awa@example.com', 'order_number' => 'AM-1', 'locale' => $locale]);
            (new WithdrawalReceivedMail($withdrawal))->locale($locale)->assertDontSeeInHtml('mail.withdrawal');
        }
    }

    public function test_the_app_signs_in_with_a_token_and_sees_only_its_orders(): void
    {
        $user = User::factory()->create();
        $mine = Order::factory()->for($user, 'user')->create();
        Order::factory()->create();

        $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password', 'device_name' => 'Pixel'])->assertOk()->json('data.token');
        $this->getJson('/api/v1/account/orders', ['Authorization' => "Bearer {$token}"])->assertJsonCount(1, 'data')->assertJsonPath('data.0.number', $mine->number);
    }

    public function test_registration_cannot_choose_a_role(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Awa', 'email' => 'awa@example.com', 'password' => 'ein-langes-wort', 'password_confirmation' => 'ein-langes-wort',
            'role' => 'admin', 'device_name' => 'test',
        ])->assertCreated()->assertJsonPath('data.role', 'customer');
    }

    public function test_pages_reach_react_and_unknown_api_paths_stay_json(): void
    {
        $this->get('/')->assertOk()->assertSee('id="boutique"', false);
        $this->get('/produkte/reis')->assertOk()->assertSee('id="boutique"', false);
        $this->get('/admin/orders')->assertOk()->assertSee('id="admin"', false);
        $this->getJson('/api/v1/nothing')->assertNotFound();
    }

    public function test_the_old_catalogue_is_imported_once_and_edits_are_kept(): void
    {
        Storage::fake('public');
        $folder = sys_get_temp_dir().'/catalogue-'.uniqid();
        File::makeDirectory("{$folder}/images", recursive: true);
        imagepng(imagecreatetruecolor(20, 10), "{$folder}/images/a.png");
        $row = ['short_description' => '', 'sale_price_cents' => null, 'regular_price_cents' => 500, 'in_stock' => true, 'published' => true, 'category_source_ids' => [71], 'images' => [['file' => 'images/a.png', 'alt' => '']]];
        File::put("{$folder}/categories.json", json_encode([['source_id' => 71, 'slug' => 'produits-surgeles', 'name' => 'Surgelés', 'description' => '', 'image' => null]]));
        File::put("{$folder}/products.json", json_encode([
            [...$row, 'source_id' => 10, 'slug' => 'jus', 'name' => 'Jus &amp; Co', 'description' => '<p>Frais [cite : a.jpg]<script>x()</script></p><ul><li><p>Format : $800\\text{ g}$</p></li></ul>', 'price_cents' => 500, 'variants' => []],
            [...$row, 'source_id' => 2411, 'slug' => 'kadji', 'name' => 'Bière', 'description' => 'Bière camerounaise', 'price_cents' => 300, 'variants' => []],
            [...$row, 'source_id' => 11, 'slug' => 'pack', 'name' => 'Pack', 'description' => '', 'price_cents' => 2000, 'variants' => array_map(
                fn (int $id, string $taste): array => ['source_id' => $id, 'attributes' => [['name' => 'Goût', 'value' => $taste]], 'price_cents' => 2000, 'regular_price_cents' => 2000, 'sale_price_cents' => null, 'in_stock' => true, 'images' => ['images/a.png']],
                [12, 13], ['cocktail', 'fruits rouges'],
            )],
        ]));

        $this->artisan('catalogue:import', ['folder' => $folder])->assertSuccessful();
        $juice = Product::firstWhere('source_id', 10);
        $this->assertSame(['Jus & Co', "Frais\n– Format : 800 g", 'produits-surgeles'], [$juice->translate('name'), $juice->translate('description'), $juice->category->slug]);
        $this->assertSame('frozen', $juice->storage->value);
        $this->assertSame(['pack-cocktail', 'pack-fruits-rouges'], Product::whereIn('source_id', [12, 13])->orderBy('id')->pluck('slug')->all());

        $beer = Product::firstWhere('source_id', 2411);
        $this->assertSame(['fr' => 'Bière', 'de' => 'Kadji Beer – Einzelflasche', 'en' => 'Kadji Beer – Single bottle'], $beer->name);
        $this->assertSame([true, 18, 'Bière camerounaise'], [$beer->contains_alcohol, $beer->min_age, $beer->translate('description', 'fr')]);

        $juice->update(['price_cents' => 999]);
        $this->artisan('catalogue:import', ['folder' => $folder])->assertSuccessful();
        $this->assertSame([4, 999], [Product::count(), $juice->refresh()->price_cents]);
        File::deleteDirectory($folder);
    }

    public function test_cut_out_photos_go_first_can_be_replaced_and_keep_the_original(): void
    {
        Storage::fake('public');
        $folder = sys_get_temp_dir().'/cutouts-'.uniqid();
        File::makeDirectory($folder);
        $picture = imagecreatetruecolor(20, 10);
        imagesavealpha($picture, true);
        imagefill($picture, 0, 0, imagecolorallocatealpha($picture, 0, 0, 0, 127));
        imagewebp($picture, "{$folder}/gari.webp");
        imagewebp($picture, "{$folder}/unknown.webp");
        $product = Product::factory()->create(['slug' => 'gari']);
        $original = $product->images()->create(['path' => 'products/original.webp', 'position' => 0]);

        $this->artisan('catalogue:cutouts', ['folder' => $folder])->assertSuccessful();
        $this->artisan('catalogue:cutouts', ['folder' => $folder])->assertSuccessful();

        $images = $product->refresh()->images;
        $this->assertCount(2, $images);
        $this->assertTrue($images->last()->is($original));

        $previous = $images->first()->path;
        $this->artisan('catalogue:cutouts', ['folder' => $folder, '--replace' => true])->assertSuccessful();
        $images = $product->refresh()->images;
        $this->assertCount(2, $images);
        $this->assertNotSame($previous, $images->first()->path);
        Storage::disk('public')->assertMissing($previous);
        Storage::disk('public')->assertExists($images->first()->path);

        File::cleanDirectory($folder);
        $remove = ['folder' => $folder, '--remove' => ['gari']];
        $this->artisan('catalogue:cutouts', $remove)->assertSuccessful();
        $this->artisan('catalogue:cutouts', $remove)->assertSuccessful();
        $this->assertTrue($product->refresh()->images->sole()->is($original));

        $this->artisan('catalogue:cutouts', ['folder' => "{$folder}/missing"])->assertFailed();
        File::deleteDirectory($folder);
    }
}
