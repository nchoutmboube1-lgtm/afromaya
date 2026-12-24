<?php

return [
    'options' => [
        'uber_morning' => [
            'name' => 'Lieferung am Vormittag',
            'description' => 'Abholung im Laden um 9:30 Uhr, danach direkt zu Ihnen.',
        ],
        'uber_evening' => [
            'name' => 'Lieferung am Abend',
            'description' => 'Abholung im Laden um 18:00 Uhr, danach direkt zu Ihnen.',
        ],
        'dhl' => [
            'name' => 'DHL Paket',
            'description' => 'Versand in ganz Deutschland. Nicht für Tiefkühl- und Frischware.',
        ],
        'pickup' => [
            'name' => 'Abholung im Laden',
            'description' => 'Kostenlos, Frankfurter Allee 267, 10317 Berlin.',
        ],
    ],
    'reasons' => [
        'out_of_area' => 'Diese Adresse liegt außerhalb des Liefergebiets.',
        'unknown_address' => 'Diese Adresse wurde nicht gefunden.',
        'too_big' => 'Der Warenkorb ist für diese Lieferart zu schwer oder zu groß.',
        'needs_cooling' => 'Tiefkühl- und Frischware wird nicht mit DHL verschickt.',
        'unavailable' => 'Diese Lieferart ist gerade nicht verfügbar. Bitte versuchen Sie es später noch einmal.',
    ],
];
