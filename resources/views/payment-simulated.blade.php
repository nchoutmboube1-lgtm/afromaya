<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Paiement de test</title>
    <style>
        body { font: 18px/1.5 system-ui, sans-serif; background: #f6f0e2; color: #3c2918; display: grid; place-items: center; min-height: 100vh; margin: 0; }
        main { background: #fff; padding: 2rem; border: 2px solid #c1964d; max-width: 26rem; }
        button { font: inherit; padding: .75rem 1rem; width: 100%; margin-top: .75rem; border: 2px solid #3c2918; background: #fff; color: #3c2918; cursor: pointer; }
        button[value=paid] { background: #3c2918; color: #fff; }
    </style>
</head>
<body>
<main>
    <h1>Paiement de test</h1>
    <p>Cette page remplace Apple Pay, Google Pay, PayPal et Klarna sur votre ordinateur. Aucun argent n’est débité.</p>
    <p>Commande {{ $order->number }} : <strong>{{ Number::currency($order->total_cents / 100, 'EUR', 'fr') }}</strong></p>
    <form method="post" action="{{ $action }}">
        @csrf
        <button name="result" value="paid">Simuler un paiement réussi</button>
        <button name="result" value="failed">Simuler un paiement refusé</button>
    </form>
</main>
</body>
</html>
