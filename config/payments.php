<?php

return [

    /*
    | "simulated" shows a local test page instead of a payment provider and is refused in production.
    | "stripe" offers Apple Pay, Google Pay, PayPal and Klarna on Stripe's hosted page.
    */
    'driver' => env('PAYMENT_DRIVER', 'simulated'),

    'stripe' => [
        'secret' => env('STRIPE_SECRET'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
        'version' => '2026-09-30.endive',
        /* Apple Pay and Google Pay are part of "card" at Stripe. */
        'methods' => ['card', 'paypal', 'klarna'],
    ],

];
