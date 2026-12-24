# Afroshop MAYA

Boutique en ligne et tableau de bord : Laravel (API), React (écrans). L'application Android utilisera la même API.

## Lancer le projet sur Windows

1. Installer [Laravel Herd](https://herd.laravel.com/windows) (PHP et Composer), [Node.js 22 ou plus](https://nodejs.org) et [Git](https://git-scm.com).
2. Dans un terminal, à la racine du projet :

   ```
   composer run setup
   php artisan storage:link
   php artisan shop:admin votre@adresse.de
   ```

3. Importer les produits et les photos, depuis le dossier où se trouve `catalogue-originaux.tar` :

   ```
   tar -xf catalogue-originaux.tar
   ```

   puis, dans le projet : `php artisan catalogue:import C:\chemin\vers\catalogue`

4. Démarrer : `composer run dev`, puis ouvrir <http://localhost:8000> (boutique) et <http://localhost:8000/admin> (tableau de bord).

Rien n'est mis en ligne. Les données sont dans `database/database.sqlite`, et les e-mails sont écrits dans `storage/logs/laravel.log`.

### En cas de problème

- **Un autre site s'affiche sur le port 8000** : un autre projet l'utilise déjà, et le serveur peut démarrer sans le signaler. Choisir un autre port dans `.env`, puis relancer et ouvrir <http://localhost:8090> :

  ```
  APP_URL=http://localhost:8090
  SERVER_PORT=8090
  ```

- **Les pages sont lentes** : OPcache est sans doute désactivé. `php --ini` indique le fichier `php.ini` à modifier. Y mettre `zend_extension=opcache` et `opcache.enable=1`, puis relancer.
- **Page blanche après un arrêt brutal de `composer run dev`** : supprimer le fichier `public/hot`, puis relancer.

## Paiement et livraison

Par défaut, tout est simulé : une page de test remplace le paiement et aucun coursier n'est appelé. Les réglages sont dans le fichier `.env`, qui ne va jamais sur GitHub.

| Service | Réglages | Adresse à déclarer chez le service |
| --- | --- | --- |
| Stripe (Apple Pay, Google Pay, PayPal, Klarna) | `PAYMENT_DRIVER=stripe`, `STRIPE_*` | `/api/v1/webhooks/stripe` |
| Uber Direct et DHL | `DELIVERY_MODE=live`, `UBER_DIRECT_*`, `DHL_*` | `/api/v1/webhooks/uber-direct` |

Les tarifs DHL, les heures de collecte et les limites de poids sont dans `config/delivery.php`.

Une fois le site en ligne, `php artisan schedule:run` doit tourner chaque minute (commandes jamais payées, suivi DHL) et `php artisan queue:work` en continu (e-mails).

## Rôles du tableau de bord

| Rôle | Accès |
| --- | --- |
| `admin` | Tout, y compris les comptes |
| `manager` (gestionnaire) | Ventes, commandes, remboursements, catalogue |
| `catalog` (agent de remplissage) | Produits et catégories |
| `preparer` (préparateur) | Commandes à préparer et à remettre, sans les montants |

## Organisation du code

- `routes/api.php` : toutes les adresses de l'API, sous `/api/v1`
- `app/Services/Orders` : panier, commande, changements de statut
- `app/Services/Shipping` : un fichier par transporteur
- `app/Services/Payments` : paiement
- `resources/js/boutique`, `resources/js/admin`, `resources/js/shared` : écrans React et code commun

Tests : `php artisan test` et `npm run typecheck`.
