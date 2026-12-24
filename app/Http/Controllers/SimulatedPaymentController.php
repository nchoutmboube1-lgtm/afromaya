<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\Orders\OrderWorkflow;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Local stand-in for the payment provider. Never available in production.
 */
class SimulatedPaymentController extends Controller
{
    public function show(Request $request, Order $order): View
    {
        $this->guard();

        return view('payment-simulated', ['order' => $order, 'action' => $request->fullUrl()]);
    }

    public function store(Order $order, Request $request, OrderWorkflow $workflow): RedirectResponse
    {
        $this->guard();

        $request->input('result') === 'paid' ? $workflow->markPaid($order) : $workflow->cancelUnpaid($order);

        return redirect($order->trackingUrl());
    }

    private function guard(): void
    {
        abort_if(app()->isProduction() || config('payments.driver') !== 'simulated', 404);
    }
}
