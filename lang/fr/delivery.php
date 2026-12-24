<?php

return [
    'options' => [
        'uber_morning' => [
            'name' => 'Livraison le matin',
            'description' => 'Départ de la boutique à 9 h 30, puis directement chez vous.',
        ],
        'uber_evening' => [
            'name' => 'Livraison le soir',
            'description' => 'Départ de la boutique à 18 h, puis directement chez vous.',
        ],
        'dhl' => [
            'name' => 'DHL',
            'description' => 'Envoi dans toute l’Allemagne. Pas pour les surgelés ni les produits frais.',
        ],
        'pickup' => [
            'name' => 'Retrait en boutique',
            'description' => 'Gratuit, Frankfurter Allee 267, 10317 Berlin.',
        ],
    ],
    'reasons' => [
        'out_of_area' => 'Cette adresse est hors de la zone de livraison.',
        'unknown_address' => 'Cette adresse est introuvable.',
        'too_big' => 'Le panier est trop lourd ou trop grand pour ce mode de livraison.',
        'needs_cooling' => 'Les surgelés et les produits frais ne partent pas avec DHL.',
        'unavailable' => 'Ce mode de livraison est indisponible pour le moment. Réessayez plus tard.',
    ],
];
