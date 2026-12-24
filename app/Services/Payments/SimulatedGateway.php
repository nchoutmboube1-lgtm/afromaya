<?php

namespace App\Services\Payments;

use App\Models\Order;
use Illuminate\Support\Facades\URL;

class SimulatedGateway implements PaymentGateway
{
    public function start(Order $order): PaymentPage
    {
        return new PaymentPage(URL::signedRoute('payment.simulated', $order), "simulated-{$order->number}");
    }

    public function refund(Order $order): void {}
}
