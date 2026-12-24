<?php

return [

    /*
    | "simulated" needs no account and never contacts a carrier. "live" uses the credentials below.
    */
    'mode' => env('DELIVERY_MODE', 'simulated'),

    /*
    | Used when a product has no weight yet. The dashboard lists these products.
    */
    'default_item_weight_g' => (int) env('DELIVERY_DEFAULT_ITEM_WEIGHT_G', 500),

    /*
    | Names and descriptions are in lang/{locale}/delivery.php.
    | An order placed before "cutoff" leaves the same day at "collection".
    */
    'options' => [
        'uber_morning' => ['carrier' => 'uber_direct', 'slot' => 'morning', 'collection' => '09:30', 'cutoff' => '08:30'],
        'uber_evening' => ['carrier' => 'uber_direct', 'slot' => 'evening', 'collection' => '18:00', 'cutoff' => '16:30'],
        'dhl' => ['carrier' => 'dhl', 'slot' => 'morning', 'collection' => '09:30', 'cutoff' => '08:30'],
        'pickup' => ['carrier' => null, 'slot' => null, 'collection' => null, 'cutoff' => null],
    ],

    'uber_direct' => [
        'base_url' => 'https://api.uber.com/v1',
        'auth_url' => 'https://auth.uber.com/oauth/v2/token',
        'customer_id' => env('UBER_DIRECT_CUSTOMER_ID'),
        'client_id' => env('UBER_DIRECT_CLIENT_ID'),
        'client_secret' => env('UBER_DIRECT_CLIENT_SECRET'),
        'webhook_key' => env('UBER_DIRECT_WEBHOOK_KEY'),
        'max_weight_g' => 10000,
        'max_side_mm' => 400,
        'simulated_fee_cents' => 790,
    ],

    'dhl' => [
        'base_url' => env('DHL_SANDBOX', true)
            ? 'https://api-sandbox.dhl.com/parcel/de'
            : 'https://api-eu.dhl.com/parcel/de',
        'tracking_url' => 'https://api-eu.dhl.com/track/shipments',
        'api_key' => env('DHL_API_KEY'),
        'api_secret' => env('DHL_API_SECRET'),
        'username' => env('DHL_USERNAME'),
        'password' => env('DHL_PASSWORD'),
        'billing_number' => env('DHL_BILLING_NUMBER'),
        /*
        | DHL has no price call in its shipping API: the customer pays these rates
        | (maximum weight in grams => cents). Public prices 2026, replace them with the contract's.
        */
        'rates' => [2000 => 619, 5000 => 769, 10000 => 1049, 20000 => 1899, 31500 => 2399],
        'max_side_mm' => 1200,
        /* 1.19 EUR + 19 % VAT */
        'age_check_cents' => 142,
    ],

];
