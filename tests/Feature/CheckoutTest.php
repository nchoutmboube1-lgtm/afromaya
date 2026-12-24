<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Mail\OrderStatusMail;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private const array BERLIN = ['street' => 'Karl-Marx-Allee 1', 'postal_code' => '10178', 'city' => 'Berlin'];

    private const array MUNICH = ['street' => 'Marienplatz 1', 'postal_code' => '80331', 'city' => 'München'];

    /**
     * @param  array<string, mixed>  $changes
     * @return array<string, mixed>
     */
    private function cart(Product $product, array $changes = [], int $quantity = 2): array
    {
        return [
            'items' => [['product_slug' => $product->slug, 'quantity' => $quantity]],
            'delivery_option' => 'uber_morning',
            'address' => self::BERLIN,
            'customer' => ['name' => 'Awa Diop', 'email' => 'awa@example.com', 'phone' => '0176 1234567'],
            ...$changes,
        ];
    }

    public function test_the_customer_pays_products_deposit_and_delivery(): void
    {
        $product = Product::factory()->create(['price_cents' => 450, 'deposit_cents' => 25, 'stock' => 5]);

        $response = $this->postJson('/api/v1/orders', $this->cart($product, ['expected_total_cents' => 1740]))
            ->assertCreated()->assertJsonStructure(['data' => ['number', 'tracking_token', 'payment_url']]);

        $order = Order::sole();
        $this->assertSame([900, 50, 790, 1740], [$order->subtotal_cents, $order->deposit_cents, $order->delivery_cents, $order->total_cents]);
        $this->assertSame(OrderStatus::PendingPayment, $order->status);
        $this->assertSame(3, $product->refresh()->stock);

        $this->getJson("/api/v1/orders/{$order->number}?token={$response->json('data.tracking_token')}")
            ->assertOk()->assertJsonPath('data.status', 'pending_payment')->assertJsonPath('data.payment_url', $response->json('data.payment_url'));
        $this->getJson("/api/v1/orders/{$order->number}?token=wrong")->assertNotFound();
        $this->getJson("/api/v1/orders/{$order->number}")->assertNotFound();
    }

    public function test_a_simulated_payment_confirms_the_order(): void
    {
        Mail::fake();
        $url = $this->postJson('/api/v1/orders', $this->cart(Product::factory()->create()))->json('data.payment_url');

        $this->get($url)->assertOk();
        $this->post($url, ['result' => 'paid'])->assertRedirect(Order::sole()->trackingUrl());

        $this->assertSame(OrderStatus::Received, Order::sole()->status);
        Mail::assertQueued(OrderStatusMail::class, 'awa@example.com');
    }

    public function test_the_payment_page_needs_its_signature(): void
    {
        $order = Order::factory()->unpaid()->create();

        $this->post("/paiement-test/{$order->number}", ['result' => 'paid'])->assertForbidden();
        $this->assertSame(OrderStatus::PendingPayment, $order->refresh()->status);
    }

    public function test_a_refused_payment_gives_the_stock_back(): void
    {
        $product = Product::factory()->create(['stock' => 5]);
        $url = $this->postJson('/api/v1/orders', $this->cart($product))->json('data.payment_url');

        $this->post($url, ['result' => 'failed']);
        $this->post($url, ['result' => 'failed']);

        $this->assertSame(OrderStatus::Cancelled, Order::sole()->status);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_orders_never_paid_are_cancelled_after_a_while(): void
    {
        $product = Product::factory()->create(['stock' => 5]);
        $this->postJson('/api/v1/orders', $this->cart($product))->assertCreated();

        $this->artisan('orders:cancel-unpaid');
        $this->assertSame(OrderStatus::PendingPayment, Order::sole()->status);

        $this->travel(2)->hours();
        $this->artisan('orders:cancel-unpaid');
        $this->assertSame(OrderStatus::Cancelled, Order::sole()->status);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_the_same_checkout_sent_twice_creates_one_order(): void
    {
        $cart = $this->cart(Product::factory()->create(), ['client_reference' => (string) Str::uuid()]);

        $first = $this->postJson('/api/v1/orders', $cart)->json('data');
        $this->postJson('/api/v1/orders', $cart)->assertCreated()->assertJsonPath('data', $first);
        $this->assertSame(1, Order::count());
    }

    public function test_a_total_that_changed_is_not_charged(): void
    {
        $this->postJson('/api/v1/orders', $this->cart(Product::factory()->create(), ['expected_total_cents' => 1]))->assertConflict();
        $this->assertSame(0, Order::count());
    }

    public function test_products_without_price_or_stock_cannot_be_ordered(): void
    {
        foreach ([['price_cents' => null], ['stock' => 1], ['available' => false], ['published' => false]] as $state) {
            $this->postJson('/api/v1/orders', $this->cart(Product::factory()->create($state)))->assertUnprocessable();
        }

        $this->assertSame(0, Order::count());
    }

    public function test_alcohol_needs_an_age_confirmation(): void
    {
        $product = Product::factory()->alcohol(18)->create();

        $this->postJson('/api/v1/orders', $this->cart($product))->assertJsonValidationErrorFor('age_confirmed');
        $this->postJson('/api/v1/orders', $this->cart($product, ['age_confirmed' => true]))->assertCreated();
        $this->assertSame(18, Order::sole()->min_age);
    }

    /**
     * @param  array<string, string>  $address
     * @param  array<string, mixed>  $product
     * @param  array<string, ?int>  $expected
     */
    #[DataProvider('deliveryCases')]
    public function test_delivery_options_follow_the_address_and_the_cart(array $address, array $product, array $expected): void
    {
        $response = $this->postJson('/api/v1/cart/quote', $this->cart(Product::factory()->create($product), ['address' => $address, 'delivery_option' => null]))->assertOk();

        $prices = collect($response->json('data.delivery_options'))->filter(fn (array $option): bool => $option['available'])->pluck('price_cents', 'code');
        $this->assertSame($expected, $prices->all());
    }

    /**
     * @return array<string, array{array<string, string>, array<string, mixed>, array<string, int>}>
     */
    public static function deliveryCases(): array
    {
        return [
            'Berlin' => [self::BERLIN, [], ['uber_morning' => 790, 'uber_evening' => 790, 'dhl' => 619, 'pickup' => 0]],
            'Munich' => [self::MUNICH, [], ['dhl' => 619, 'pickup' => 0]],
            'frozen in Berlin' => [self::BERLIN, ['storage' => 'frozen'], ['uber_morning' => 790, 'uber_evening' => 790, 'pickup' => 0]],
            'frozen to Munich' => [self::MUNICH, ['storage' => 'frozen'], ['pickup' => 0]],
            'too heavy for Uber' => [self::BERLIN, ['weight_g' => 6000], ['dhl' => 1899, 'pickup' => 0]],
            'alcohol by DHL' => [self::MUNICH, ['min_age' => 16], ['dhl' => 761, 'pickup' => 0]],
        ];
    }

    public function test_the_quote_reports_problems_in_the_requested_language(): void
    {
        $cart = $this->cart(Product::factory()->frozen()->create(), ['address' => self::MUNICH, 'delivery_option' => 'dhl']);

        $this->postJson('/api/v1/cart/quote', $cart, ['Accept-Language' => 'fr'])->assertOk()
            ->assertJsonPath('data.problems.0.message', 'Les surgelés et les produits frais ne partent pas avec DHL.')
            ->assertJsonPath('data.delivery_cents', null);
        $this->postJson('/api/v1/orders', $cart)->assertUnprocessable();
    }

    public function test_collection_skips_sundays_and_past_cutoffs(): void
    {
        $morning = fn (): string => collect($this->getJson('/api/v1/delivery-options')->json('data'))->firstWhere('code', 'uber_morning')['collection_at'];

        $this->travelTo('2027-01-08 07:00:00');
        $this->assertSame('2027-01-08T08:30:00Z', $morning());

        $this->travelTo('2027-01-09 09:00:00');
        $this->assertSame('2027-01-11T08:30:00Z', $morning());
    }

    public function test_pickup_needs_no_address(): void
    {
        $cart = $this->cart(Product::factory()->create(['price_cents' => 500]), ['delivery_option' => 'pickup']);
        unset($cart['address']);

        $this->postJson('/api/v1/orders', $cart)->assertCreated();
        $this->assertSame(1000, Order::sole()->total_cents);
        $this->postJson('/api/v1/orders', [...$cart, 'delivery_option' => 'dhl'])->assertJsonValidationErrorFor('address');
    }

    public function test_stripe_page_offers_the_chosen_methods_for_the_exact_total(): void
    {
        config(['payments.driver' => 'stripe', 'payments.stripe.secret' => 'sk_test']);
        Http::fake(['api.stripe.com/*' => Http::response(['id' => 'cs_1', 'url' => 'https://checkout.stripe.com/x'])]);

        $product = Product::factory()->create(['price_cents' => 450, 'deposit_cents' => 25]);
        $this->postJson('/api/v1/orders', $this->cart($product))->assertCreated()->assertJsonPath('data.payment_url', 'https://checkout.stripe.com/x');

        Http::assertSent(function ($request): bool {
            parse_str($request->body(), $body);
            $total = array_sum(array_map(fn (array $line): int => $line['quantity'] * $line['price_data']['unit_amount'], $body['line_items']));

            return $total === Order::sole()->total_cents && $body['allowed_payment_method_types'] === ['card', 'paypal', 'klarna'];
        });
    }

    public function test_an_unreachable_payment_provider_leaves_no_open_order(): void
    {
        config(['payments.driver' => 'stripe', 'payments.stripe.secret' => 'sk_test']);
        Http::fake(['api.stripe.com/*' => Http::response([], 500)]);
        $product = Product::factory()->create(['stock' => 5]);

        $this->postJson('/api/v1/orders', $this->cart($product))->assertStatus(502);

        $this->assertSame(OrderStatus::Cancelled, Order::sole()->status);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_only_a_signed_stripe_message_with_the_right_amount_confirms(): void
    {
        config(['payments.stripe.webhook_secret' => 'whsec']);
        $order = Order::factory()->unpaid()->create();

        $send = function (int $amount, string $secret, ?int $time = null) use ($order) {
            $body = json_encode(['type' => 'checkout.session.completed', 'data' => ['object' => [
                'client_reference_id' => $order->number, 'payment_status' => 'paid', 'amount_total' => $amount, 'currency' => 'eur', 'payment_intent' => 'pi_1',
            ]]]);
            $time ??= now()->timestamp;

            return $this->call('POST', '/api/v1/webhooks/stripe', server: [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_STRIPE_SIGNATURE' => "t={$time},v1=".hash_hmac('sha256', "{$time}.{$body}", $secret),
            ], content: $body);
        };

        $send($order->total_cents, 'forged')->assertBadRequest();
        $send($order->total_cents, 'whsec', now()->subHour()->timestamp)->assertBadRequest();
        $send(1, 'whsec')->assertNoContent();
        $this->assertSame(PaymentStatus::Pending, $order->refresh()->payment_status);

        $send($order->total_cents, 'whsec')->assertNoContent();
        $send($order->total_cents, 'whsec')->assertNoContent();
        $this->assertSame(OrderStatus::Received, $order->refresh()->status);
        $this->assertSame('pi_1', $order->payment_intent);
        $this->assertSame(1, $order->events()->count());
    }
}
