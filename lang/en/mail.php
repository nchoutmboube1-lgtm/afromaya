<?php

return [
    'hello' => 'Hello :name,',
    'item' => 'Item',
    'quantity' => 'Quantity',
    'price' => 'Price',
    'deposit' => 'Deposit',
    'total' => 'Total incl. VAT',
    'track' => 'Track my order',
    'rate' => 'Rate the delivery',
    'received' => [
        'subject' => 'Order :number confirmed',
        'title' => 'Thank you for your order',
        'text' => 'We have received your payment and are preparing your order :number.',
    ],
    'ready' => [
        'subject' => 'Order :number is ready',
        'title' => 'Your order is ready',
        'text' => 'You can now collect your order :number in our shop.',
    ],
    'on_the_way' => [
        'subject' => 'Order :number is on its way',
        'title' => 'Your order is on its way',
        'text' => 'Your order :number is on its way to you.',
    ],
    'delivered' => [
        'subject' => 'Order :number has been delivered',
        'title' => 'Your order has arrived',
        'text' => 'Your order :number has been delivered. Was everything all right? Tell us with one click.',
    ],
    'delivery_failed' => [
        'subject' => 'Order :number could not be delivered',
        'title' => 'The delivery did not work',
        'text' => 'Your order :number could not be delivered. We will contact you.',
    ],
    'cancelled' => [
        'subject' => 'Order :number cancelled',
        'title' => 'Your order has been cancelled',
        'text' => 'Your order :number has been cancelled. The amount paid will be refunded.',
    ],
    'withdrawal' => [
        'subject' => 'We received your withdrawal for :number',
        'title' => 'We have received your withdrawal',
        'text' => 'Your withdrawal reached us on :date. Content of your statement:',
        'number' => 'Order number',
        'name' => 'Name',
        'email' => 'Email',
        'details' => 'Details',
    ],
];
