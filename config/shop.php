<?php

return [

    'name' => env('SHOP_NAME', 'Afroshop MAYA Handels-GmbH'),
    'email' => env('SHOP_EMAIL', 'kontakt@afromaya.de'),
    'phone' => env('SHOP_PHONE', '+493047594994'),
    'address' => [
        'street' => 'Frankfurter Allee 267',
        'postal_code' => '10317',
        'city' => 'Berlin',
    ],

    /*
    | Dates are stored in UTC. This zone is used for collection times and daily sales.
    */
    'timezone' => 'Europe/Berlin',

    /* The first language is the default one. */
    'locales' => ['de', 'fr', 'en'],

    /*
    | Days without collection, on top of Sundays (YYYY-MM-DD).
    */
    'closed_dates' => array_filter(explode(',', (string) env('SHOP_CLOSED_DATES', ''))),

    /* Unpaid orders are cancelled and their stock released after this delay. */
    'unpaid_order_minutes' => 60,

];
