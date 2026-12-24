<x-mail::message>
# {{ __("mail.{$status->value}.title") }}

{{ __('mail.hello', ['name' => $order->customer_name]) }}

{{ __("mail.{$status->value}.text", ['number' => $order->number]) }}

@if ($items->isNotEmpty())
<x-mail::table>
| {{ __('mail.item') }} | {{ __('mail.quantity') }} | {{ __('mail.price') }} |
|:--|:-:|--:|
@foreach ($items as $item)
| {{ str_replace('|', '/', trim("{$item->name} {$item->format}")) }} | {{ $item->quantity }} | {{ Number::currency($item->unit_price_cents * $item->quantity / 100, 'EUR', app()->getLocale()) }} |
@endforeach
@if ($order->deposit_cents)
| {{ __('mail.deposit') }} | | {{ Number::currency($order->deposit_cents / 100, 'EUR', app()->getLocale()) }} |
@endif
| {{ __("delivery.options.{$order->delivery_option}.name") }} | | {{ Number::currency($order->delivery_cents / 100, 'EUR', app()->getLocale()) }} |
| **{{ __('mail.total') }}** | | **{{ Number::currency($order->total_cents / 100, 'EUR', app()->getLocale()) }}** |
</x-mail::table>
@endif

<x-mail::button :url="$order->trackingUrl()">
{{ $asksFeedback ? __('mail.rate') : __('mail.track') }}
</x-mail::button>

{{ config('shop.name') }}<br>
{{ config('shop.address.street') }}, {{ config('shop.address.postal_code') }} {{ config('shop.address.city') }}
</x-mail::message>
