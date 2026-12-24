<?php

namespace App\Services\Payments;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/**
 * Stripe's hosted page: https://docs.stripe.com/api/checkout/sessions/create
 */
class StripeGateway implements PaymentGateway
{
    public function start(Order $order): PaymentPage
    {
        $lines = $order->items->map(fn (OrderItem $item): array => $this->line(
            trim("{$item->name} {$item->format}"),
            $item->unit_price_cents + $item->unit_deposit_cents,
            $item->quantity,
        ));

        if ($order->delivery_cents > 0) {
            $lines->push($this->line(__("delivery.options.{$order->delivery_option}.name", locale: $order->locale), $order->delivery_cents, 1));
        }

        $session = $this->client("checkout-{$order->number}")->post('checkout/sessions', [
            'mode' => 'payment',
            'line_items' => $lines->all(),
            'allowed_payment_method_types' => config('payments.stripe.methods'),
            'customer_email' => $order->email,
            'locale' => $order->locale,
            'client_reference_id' => $order->number,
            'payment_intent_data' => ['metadata' => ['order' => $order->number]],
            'expires_at' => $order->created_at->addMinutes(config('shop.unpaid_order_minutes'))->timestamp,
            'success_url' => $order->trackingUrl(),
            'cancel_url' => $order->trackingUrl(),
        ])->throw();

        return new PaymentPage($session->json('url'), $session->json('id'));
    }

    public function refund(Order $order): void
    {
        $this->client("refund-{$order->number}")
            ->post('refunds', ['payment_intent' => $order->payment_intent])
            ->throw();
    }

    /**
     * Checks the "Stripe-Signature" header and refuses messages older than five minutes.
     */
    public static function isAuthentic(string $body, ?string $header): bool
    {
        $secret = config('payments.stripe.webhook_secret');

        if (! $secret || ! $header) {
            return false;
        }

        $timestamp = null;
        $signatures = [];

        foreach (explode(',', $header) as $part) {
            [$name, $value] = array_pad(explode('=', trim($part), 2), 2, '');

            if ($name === 't') {
                $timestamp = (int) $value;
            } elseif ($name === 'v1') {
                $signatures[] = $value;
            }
        }

        if (! $timestamp || abs(now()->timestamp - $timestamp) > 300) {
            return false;
        }

        $expected = hash_hmac('sha256', "{$timestamp}.{$body}", $secret);

        return array_any($signatures, fn (string $signature): bool => hash_equals($expected, $signature));
    }

    /**
     * @return array<string, mixed>
     */
    private function line(string $name, int $cents, int $quantity): array
    {
        return [
            'quantity' => $quantity,
            'price_data' => ['currency' => 'eur', 'unit_amount' => $cents, 'product_data' => ['name' => $name]],
        ];
    }

    private function client(string $idempotencyKey): PendingRequest
    {
        return Http::baseUrl('https://api.stripe.com/v1')
            ->asForm()
            ->withToken(config('payments.stripe.secret'))
            ->withHeaders([
                'Stripe-Version' => config('payments.stripe.version'),
                'Idempotency-Key' => $idempotencyKey,
            ])
            ->timeout(20);
    }
}
