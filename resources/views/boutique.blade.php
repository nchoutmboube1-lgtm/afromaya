<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ config('shop.name') }}</title>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/boutique/main.tsx'])
</head>
<body>
    <div id="boutique"></div>
</body>
</html>
