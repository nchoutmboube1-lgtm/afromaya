<?php

namespace App\Http\Controllers\Webhooks;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\Orders\OrderWorkflow;
use App\Services\Payments\StripeGateway;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class StripeWebhookController extends Controller
{
    public function __invoke(Request $request, OrderWorkflow $workflow): Response
    {
        abort_unless(StripeGateway::isAuthentic($request->getContent(), $request->header('Stripe-Signature')), 400);

        $session = $request->json('data.object', []);
        $order = Order::firstWhere('number', $session['client_reference_id'] ?? '');

        if ($order) {
            match ($request->json('type')) {
                'checkout.session.completed', 'checkout.session.async_payment_succeeded' => $this->paid($order, $session, $workflow),
                'checkout.session.async_payment_failed', 'checkout.session.expired' => $workflow->cancelUnpaid($order),
                default => null,
            };
        }

        return response()->noContent();
    }

    /**
     * @param  array<string, mixed>  $session
     */
    private function paid(Order $order, array $session, OrderWorkflow $workflow): void
    {
        if (($session['payment_status'] ?? null) !== 'paid') {
            return;
        }

        if ($session['amount_total'] !== $order->total_cents || $session['currency'] !== 'eur') {
            Log::critical('Stripe amount differs from the order', ['order' => $order->number]);

            return;
        }

        $workflow->markPaid($order, $session['payment_intent'] ?? null);
    }
}
