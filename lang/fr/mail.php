<?php

return [
    'hello' => 'Bonjour :name,',
    'item' => 'Article',
    'quantity' => 'Quantité',
    'price' => 'Prix',
    'deposit' => 'Consigne',
    'total' => 'Total TTC',
    'track' => 'Suivre ma commande',
    'rate' => 'Donner mon avis',
    'received' => [
        'subject' => 'Commande :number confirmée',
        'title' => 'Merci pour votre commande',
        'text' => 'Nous avons reçu votre paiement et nous préparons votre commande :number.',
    ],
    'ready' => [
        'subject' => 'La commande :number est prête',
        'title' => 'Votre commande est prête',
        'text' => 'Vous pouvez venir chercher votre commande :number en boutique.',
    ],
    'on_the_way' => [
        'subject' => 'La commande :number est en route',
        'title' => 'Votre commande est en route',
        'text' => 'Votre commande :number est en chemin vers chez vous.',
    ],
    'delivered' => [
        'subject' => 'La commande :number est livrée',
        'title' => 'Votre commande est arrivée',
        'text' => 'Votre commande :number a été livrée. Tout s’est bien passé ? Dites-le-nous en un clic.',
    ],
    'delivery_failed' => [
        'subject' => 'La commande :number n’a pas pu être livrée',
        'title' => 'La livraison n’a pas abouti',
        'text' => 'Votre commande :number n’a pas pu être livrée. Nous allons vous contacter.',
    ],
    'cancelled' => [
        'subject' => 'Commande :number annulée',
        'title' => 'Votre commande est annulée',
        'text' => 'Votre commande :number a été annulée. Le montant payé sera remboursé.',
    ],
    'withdrawal' => [
        'subject' => 'Réception de votre rétractation pour :number',
        'title' => 'Nous avons reçu votre rétractation',
        'text' => 'Votre rétractation nous est parvenue le :date. Contenu de votre déclaration :',
        'number' => 'Numéro de commande',
        'name' => 'Nom',
        'email' => 'E-mail',
        'details' => 'Précisions',
    ],
];
