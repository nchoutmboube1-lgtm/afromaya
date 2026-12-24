<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\Role;
use App\Mail\OrderStatusMail;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class DeliveryTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @param  array<string, mixed>  $data
     */
    private function uberSays(string $status, array $data = [], string $key = 'uber-key'): TestResponse
    {
        config(['delivery.uber_direct.webhook_key' => 'uber-key']);
        $body = json_encode(['kind' => 'event.delivery_status', 'delivery_id' => 'del_1', 'status' => $status, 'data' => $data]);

        return $this->call('POST', '/api/v1/webhooks/uber-direct', server: [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_UBER_SIGNATURE' => hash_hmac('sha256', $body, $key),
        ], content: $body);
    }

    private function bookedOrder(): Order
    {
        $order = Order::factory()->create(['status' => OrderStatus::Prepared]);
        $order->delivery()->create(['carrier' => 'uber_direct', 'external_id' => 'del_1', 'booked_at' => now()]);

        return $order;
    }

    public function test_uber_messages_lead_the_order_to_delivered_with_proof_and_feedback(): void
    {
        Mail::fake();
        Storage::fake('local');
        Http::fake(['proof.example/*' => Http::response('image', headers: ['Content-Type' => 'image/jpeg'])]);
        $order = $this->bookedOrder();
        $feedback = ['token' => $order->tracking_token, 'rating' => 5];

        $this->uberSays('pickup_complete')->assertNoContent();
        $this->uberSays('dropoff')->assertNoContent();
        $this->assertSame(OrderStatus::OnTheWay, $order->refresh()->status);
        $this->postJson("/api/v1/orders/{$order->number}/feedback", $feedback)->assertConflict();

        $this->uberSays('delivered', ['dropoff' => ['verification' => ['picture' => ['image_url' => 'https://proof.example/1']]]])->assertNoContent();
        $this->uberSays('dropoff')->assertNoContent();

        $this->assertSame(OrderStatus::Delivered, $order->refresh()->status);
        $this->assertSame('picture', $order->delivery->proof_type);
        Storage::disk('local')->assertExists($order->delivery->proof_path);
        Mail::assertQueued(OrderStatusMail::class, 2);

        $this->postJson("/api/v1/orders/{$order->number}/feedback", $feedback)->assertCreated();
        $this->postJson("/api/v1/orders/{$order->number}/feedback", $feedback)->assertConflict();
    }

    public function test_forged_uber_messages_are_refused(): void
    {
        $order = $this->bookedOrder();

        $this->uberSays('delivered', key: 'forged')->assertUnauthorized();
        $this->assertSame(OrderStatus::Prepared, $order->refresh()->status);
    }

    public function test_uber_is_booked_with_age_check_and_only_once(): void
    {
        config(['delivery.mode' => 'live', 'delivery.uber_direct.customer_id' => 'cus']);
        Http::fake([
            'auth.uber.com/*' => Http::response(['access_token' => 'token']),
            'api.uber.com/v1/customers/cus/deliveries' => Http::response(['id' => 'del_1', 'tracking_url' => 'https://uber.example/t', 'fee' => 812]),
        ]);
        $order = Order::factory()->create(['min_age' => 18]);
        $order->items()->create(['name' => 'Rum', 'quantity' => 2, 'unit_price_cents' => 500, 'weight_g' => 900]);
        $this->actingAs(User::factory()->role(Role::Preparer)->create());

        $this->getJson('/api/v1/admin/orders')->assertJsonPath('data.0.booked', false);
        $this->postJson("/api/v1/admin/orders/{$order->number}/delivery")->assertOk()->assertJsonPath('data.delivery.tracking_number', 'del_1');
        $this->postJson("/api/v1/admin/orders/{$order->number}/delivery")->assertConflict();
        $this->getJson('/api/v1/admin/orders')->assertJsonPath('data.0.booked', true);

        Http::assertSentCount(2);
        Http::assertSent(fn ($request): bool => ($request['dropoff_verification'] ?? null) === ['identification' => ['min_age' => 18]]
            && $request['dropoff_phone_number'] === '+49301234567');
    }

    public function test_an_address_refused_by_uber_leaves_only_dhl(): void
    {
        config(['delivery.mode' => 'live', 'delivery.uber_direct.customer_id' => 'cus']);
        Http::fake([
            'auth.uber.com/*' => Http::response(['access_token' => 'token']),
            'api.uber.com/*' => Http::response(['code' => 'address_undeliverable'], 400),
        ]);

        $options = $this->postJson('/api/v1/cart/quote', [
            'items' => [['product_slug' => Product::factory()->create()->slug, 'quantity' => 1]],
            'address' => ['street' => 'Falkenseer Chaussee 1', 'postal_code' => '13583', 'city' => 'Berlin'],
        ])->assertOk()->json('data.delivery_options');

        $this->assertSame(['dhl', 'pickup'], collect($options)->where('available', true)->pluck('code')->values()->all());
    }

    public function test_dhl_booking_keeps_the_label_and_tracking_delivers_the_order(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['delivery.mode' => 'live', 'delivery.dhl.billing_number' => '33333333330102']);
        Http::fake([
            '*/account/auth/ropc/v1/token' => Http::response(['access_token' => 'token']),
            '*/shipping/v2/orders' => Http::response(['items' => [['shipmentNo' => '0034', 'label' => ['b64' => base64_encode('%PDF')]]]]),
            '*/track/shipments*' => Http::response(['shipments' => [['status' => ['statusCode' => 'delivered']]]]),
        ]);
        $order = Order::factory()->create(['carrier' => 'dhl', 'delivery_option' => 'dhl', 'status' => OrderStatus::Prepared]);
        $order->items()->create(['name' => 'Reis', 'quantity' => 1, 'unit_price_cents' => 500, 'weight_g' => 900]);
        $this->actingAs(User::factory()->role(Role::Preparer)->create());

        $this->postJson("/api/v1/admin/orders/{$order->number}/delivery")->assertOk();
        $this->get("/api/v1/admin/orders/{$order->number}/label")->assertOk();

        $this->artisan('deliveries:refresh')->assertSuccessful();
        $this->assertSame(OrderStatus::Delivered, $order->refresh()->status);
    }

    public function test_cancelling_a_paid_order_refunds_it_and_restores_stock(): void
    {
        config(['payments.driver' => 'stripe']);
        Http::fake(['api.stripe.com/v1/refunds' => Http::response(['id' => 're_1'])]);
        $product = Product::factory()->create(['stock' => 1]);
        $order = Order::factory()->create(['payment_intent' => 'pi_1']);
        $order->items()->create(['product_id' => $product->id, 'name' => 'Reis', 'quantity' => 2, 'unit_price_cents' => 500, 'weight_g' => 500, 'stock_taken' => true]);
        $this->actingAs(User::factory()->role(Role::Manager)->create());

        $this->postJson("/api/v1/admin/orders/{$order->number}/transition", ['to' => 'cancelled'])->assertOk();

        $this->assertSame(PaymentStatus::Refunded, $order->refresh()->payment_status);
        $this->assertSame(3, $product->refresh()->stock);
        Http::assertSent(fn ($request): bool => $request['payment_intent'] === 'pi_1');
    }

    public function test_a_failed_refund_does_not_cancel(): void
    {
        config(['payments.driver' => 'stripe']);
        Http::fake(['api.stripe.com/v1/refunds' => Http::response([], 500)]);
        $order = Order::factory()->create(['payment_intent' => 'pi_1']);
        $this->actingAs(User::factory()->role(Role::Admin)->create());

        $this->postJson("/api/v1/admin/orders/{$order->number}/transition", ['to' => 'cancelled'])->assertServerError();
        $this->assertSame(OrderStatus::Received, $order->refresh()->status);
    }

    public function test_steps_cannot_be_skipped(): void
    {
        $order = Order::factory()->pickup()->create();
        $this->actingAs(User::factory()->role(Role::Admin)->create());
        $url = "/api/v1/admin/orders/{$order->number}/transition";

        $this->postJson($url, ['to' => 'handed_over'])->assertConflict();
        $this->postJson($url, ['to' => 'ready'])->assertOk();
        $this->postJson($url, ['to' => 'collected'])->assertOk()->assertJsonPath('data.next_statuses', []);
    }
}
