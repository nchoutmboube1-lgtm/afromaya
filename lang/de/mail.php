<?php

return [
    'hello' => 'Guten Tag :name,',
    'item' => 'Artikel',
    'quantity' => 'Menge',
    'price' => 'Preis',
    'deposit' => 'Pfand',
    'total' => 'Gesamt inkl. MwSt.',
    'track' => 'Bestellung verfolgen',
    'rate' => 'Lieferung bewerten',
    'received' => [
        'subject' => 'Bestellung :number bestätigt',
        'title' => 'Vielen Dank für Ihre Bestellung',
        'text' => 'wir haben Ihre Zahlung erhalten und bereiten Ihre Bestellung :number vor.',
    ],
    'ready' => [
        'subject' => 'Bestellung :number ist abholbereit',
        'title' => 'Ihre Bestellung ist abholbereit',
        'text' => 'Sie können Ihre Bestellung :number jetzt im Laden abholen.',
    ],
    'on_the_way' => [
        'subject' => 'Bestellung :number ist unterwegs',
        'title' => 'Ihre Bestellung ist unterwegs',
        'text' => 'Ihre Bestellung :number ist auf dem Weg zu Ihnen.',
    ],
    'delivered' => [
        'subject' => 'Bestellung :number wurde geliefert',
        'title' => 'Ihre Bestellung ist angekommen',
        'text' => 'Ihre Bestellung :number wurde geliefert. War alles in Ordnung? Sagen Sie es uns mit einem Klick.',
    ],
    'delivery_failed' => [
        'subject' => 'Bestellung :number konnte nicht zugestellt werden',
        'title' => 'Die Zustellung hat nicht geklappt',
        'text' => 'Ihre Bestellung :number konnte nicht zugestellt werden. Wir melden uns bei Ihnen.',
    ],
    'cancelled' => [
        'subject' => 'Bestellung :number wurde storniert',
        'title' => 'Ihre Bestellung wurde storniert',
        'text' => 'Ihre Bestellung :number wurde storniert. Der bezahlte Betrag wird erstattet.',
    ],
    'withdrawal' => [
        'subject' => 'Eingang Ihres Widerrufs zu :number',
        'title' => 'Wir haben Ihren Widerruf erhalten',
        'text' => 'Ihr Widerruf ist am :date Uhr bei uns eingegangen. Inhalt Ihrer Erklärung:',
        'number' => 'Bestellnummer',
        'name' => 'Name',
        'email' => 'E-Mail',
        'details' => 'Angaben',
    ],
];
