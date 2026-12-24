<?php

namespace App\Services\Payments;

use App\Models\Order;

interface PaymentGateway
{
    /**
     * Opens a payment page and stores its address on the order.
     */
    public function start(Order $order): PaymentPage;

    public function refund(Order $order): void;
}
