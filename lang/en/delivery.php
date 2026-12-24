<?php

return [
    'options' => [
        'uber_morning' => [
            'name' => 'Morning delivery',
            'description' => 'Leaves the shop at 9:30 am and comes straight to you.',
        ],
        'uber_evening' => [
            'name' => 'Evening delivery',
            'description' => 'Leaves the shop at 6 pm and comes straight to you.',
        ],
        'dhl' => [
            'name' => 'DHL parcel',
            'description' => 'Shipping across Germany. Not for frozen or fresh food.',
        ],
        'pickup' => [
            'name' => 'Collect in store',
            'description' => 'Free, Frankfurter Allee 267, 10317 Berlin.',
        ],
    ],
    'reasons' => [
        'out_of_area' => 'This address is outside the delivery area.',
        'unknown_address' => 'This address could not be found.',
        'too_big' => 'The cart is too heavy or too large for this delivery method.',
        'needs_cooling' => 'Frozen and fresh food cannot be sent with DHL.',
        'unavailable' => 'This delivery method is not available right now. Please try again later.',
    ],
];
