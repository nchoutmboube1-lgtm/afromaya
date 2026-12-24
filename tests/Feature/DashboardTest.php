<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @param  list<string>  $allowed
     */
    #[DataProvider('roles')]
    public function test_each_role_reaches_only_its_part(Role $role, array $allowed): void
    {
        $this->actingAs(User::factory()->role($role)->create());

        $statuses = collect(['stats/sales', 'orders', 'deliveries/today', 'products', 'products/issues', 'categories', 'users', 'withdrawals'])
            ->mapWithKeys(fn (string $path): array => [$path => $this->getJson("/api/v1/admin/{$path}")->status()]);

        $this->assertSame($allowed, $statuses->filter(fn (int $status): bool => $status === 200)->keys()->all());
        $this->assertSame([403], $statuses->except($allowed)->unique()->values()->all() ?: [403]);
    }

    /**
     * @return array<string, array{Role, list<string>}>
     */
    public static function roles(): array
    {
        $catalog = ['products', 'products/issues', 'categories'];

        return [
            'admin' => [Role::Admin, ['stats/sales', 'orders', 'deliveries/today', ...$catalog, 'users', 'withdrawals']],
            'manager' => [Role::Manager, ['stats/sales', 'orders', 'deliveries/today', ...$catalog, 'withdrawals']],
            'catalog' => [Role::Catalog, $catalog],
            'preparer' => [Role::Preparer, ['orders', 'deliveries/today']],
            'customer' => [Role::Customer, []],
        ];
    }

    public function test_visitors_and_deactivated_staff_are_locked_out(): void
    {
        $this->getJson('/api/v1/admin/me')->assertUnauthorized();

        $this->actingAs(User::factory()->role(Role::Admin)->create(['active' => false]));
        $this->getJson('/api/v1/admin/me')->assertUnauthorized();
    }

    public function test_staff_login_is_closed_to_customers(): void
    {
        $customer = User::factory()->create();
        $manager = User::factory()->role(Role::Manager)->create();
        $origin = ['Origin' => 'http://localhost'];

        $this->postJson('/api/v1/admin/login', ['email' => $customer->email, 'password' => 'password'], $origin)->assertUnprocessable();
        $this->postJson('/api/v1/admin/login', ['email' => $manager->email, 'password' => 'password'], $origin)
            ->assertOk()->assertJsonPath('data.role', 'manager');
        $this->assertAuthenticatedAs($manager, 'web');
    }

    public function test_preparers_see_no_amounts_and_no_finished_or_unpaid_orders(): void
    {
        $open = Order::factory()->create();
        $done = Order::factory()->create(['status' => OrderStatus::Delivered]);
        Order::factory()->unpaid()->create();
        $this->actingAs(User::factory()->role(Role::Preparer)->create());

        $this->getJson('/api/v1/admin/orders')->assertJsonCount(1, 'data')
            ->assertJsonMissingPath('data.0.total_cents')->assertJsonPath('meta.status_counts', ['received' => 1]);
        $this->getJson("/api/v1/admin/orders/{$open->number}")->assertJsonMissingPath('data.total_cents');
        $this->getJson("/api/v1/admin/orders/{$done->number}")->assertNotFound();
        $this->postJson("/api/v1/admin/orders/{$open->number}/transition", ['to' => 'cancelled'])->assertForbidden();
        $this->postJson("/api/v1/admin/orders/{$open->number}/transition", ['to' => 'prepared'])->assertOk();
    }

    public function test_sales_are_grouped_by_berlin_time(): void
    {
        $this->travelTo('2027-01-13 12:00:00');
        Order::factory()->create(['paid_at' => '2027-01-12 23:30:00', 'total_cents' => 1000]);
        Order::factory()->create(['paid_at' => '2027-01-12 12:00:00', 'total_cents' => 700]);
        Order::factory()->unpaid()->create();
        $this->actingAs(User::factory()->role(Role::Manager)->create());

        $this->putJson('/api/v1/admin/stats/goal', ['period' => 'day', 'goal_cents' => 5000])->assertOk();
        $day = $this->getJson('/api/v1/admin/stats/sales?period=day')->assertOk();
        $day->assertJsonPath('data.buckets.0', ['key' => '0', 'current_cents' => 1000, 'previous_cents' => 0])
            ->assertJsonPath('data.buckets.13.previous_cents', 700)->assertJsonPath('data.goal_cents', 5000);
        $this->getJson('/api/v1/admin/stats/sales?period=week')->assertJsonPath('data.buckets.2.current_cents', 1000);
        $this->getJson('/api/v1/admin/stats/sales?period=month')->assertJsonPath('data.buckets.1', ['key' => '8-14', 'current_cents' => 1700, 'previous_cents' => 0]);
    }

    public function test_the_catalogue_agent_manages_products_and_photos(): void
    {
        Storage::fake('public');
        $this->actingAs(User::factory()->role(Role::Catalog)->create());
        $category = Category::factory()->create();

        $id = $this->postJson('/api/v1/admin/products', ['name' => ['fr' => 'Huile de palme'], 'price_cents' => 500, 'category_id' => $category->id])
            ->assertCreated()->assertJsonPath('data.slug', 'huile-de-palme')->assertJsonPath('data.name.de', null)->json('data.id');
        $this->postJson('/api/v1/admin/products', ['name' => ['fr' => '']])->assertUnprocessable();
        $this->getJson('/api/v1/admin/products/issues')
            ->assertJsonPath('data', ['no_price' => 0, 'out_of_stock' => 0, 'no_category' => 0, 'no_weight' => 1, 'no_translation' => 1, 'no_min_age' => 0]);

        Product::factory()->create(['min_age' => 16]);
        $this->getJson('/api/v1/admin/products?min_age=16')->assertJsonCount(1, 'data')->assertJsonPath('data.0.min_age', 16);
        $this->getJson('/api/v1/admin/products?min_age=none')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);

        $upload = fn (): array => $this->postJson("/api/v1/admin/products/{$id}/images", ['image' => UploadedFile::fake()->image('a.jpg', 2000, 1000)])->assertOk()->json('data.images');
        $upload();
        [$first, $second] = array_column($upload(), 'id');
        $this->putJson("/api/v1/admin/products/{$id}/images/order", ['ids' => [$second, $first]])->assertJsonPath('data.images.0.id', $second);
        $this->deleteJson("/api/v1/admin/products/{$id}/images/{$first}")->assertJsonCount(1, 'data.images');
        $this->assertCount(2, Storage::disk('public')->allFiles());
        $this->postJson("/api/v1/admin/products/{$id}/images", ['image' => UploadedFile::fake()->create('a.svg', 1, 'image/svg+xml')])->assertUnprocessable();

        $this->putJson("/api/v1/admin/products/{$id}", ['stock' => 0])->assertOk()->assertJsonPath('data.price_cents', 500);
        $this->deleteJson("/api/v1/admin/categories/{$category->id}")->assertConflict();
        $this->deleteJson("/api/v1/admin/products/{$id}")->assertNoContent();
    }

    public function test_the_admin_invites_staff_and_one_admin_always_remains(): void
    {
        Notification::fake();
        $admin = User::factory()->role(Role::Admin)->create();
        $customer = User::factory()->create();
        $this->actingAs($admin);

        $id = $this->postJson('/api/v1/admin/users', ['name' => 'Moussa', 'email' => 'moussa@example.com', 'role' => 'preparer'])->assertCreated()->json('data.id');
        $this->postJson('/api/v1/admin/users', ['name' => 'X', 'email' => 'x@example.com', 'role' => 'customer'])->assertUnprocessable();
        $this->putJson("/api/v1/admin/users/{$customer->id}", ['role' => 'admin'])->assertNotFound();
        $this->putJson("/api/v1/admin/users/{$admin->id}", ['role' => 'manager'])->assertConflict();
        $this->deleteJson("/api/v1/admin/users/{$admin->id}")->assertConflict();

        $token = '';
        Notification::assertSentTo(User::find($id), ResetPassword::class, function (ResetPassword $mail, array $channels, User $user) use (&$token): bool {
            $token = $mail->token;

            return str_contains($mail->toMail($user)->actionUrl, '/admin/passwort?token=');
        });
        $this->postJson('/api/v1/auth/password/reset', [
            'token' => $token, 'email' => 'moussa@example.com', 'password' => 'ein-langes-wort', 'password_confirmation' => 'ein-langes-wort',
        ])->assertNoContent();
        $this->postJson('/api/v1/admin/login', ['email' => 'moussa@example.com', 'password' => 'ein-langes-wort', 'device_name' => 'test'])->assertOk();
    }
}
