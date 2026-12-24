<x-mail::message>
# {{ __('mail.withdrawal.title') }}

{{ __('mail.hello', ['name' => $withdrawal->name]) }}

{{ __('mail.withdrawal.text', ['date' => $receivedAt]) }}

- {{ __('mail.withdrawal.number') }}: {{ $withdrawal->order_number }}
- {{ __('mail.withdrawal.name') }}: {{ $withdrawal->name }}
- {{ __('mail.withdrawal.email') }}: {{ $withdrawal->email }}
@if ($withdrawal->comment)
- {{ __('mail.withdrawal.details') }}: {{ $withdrawal->comment }}
@endif

{{ config('shop.name') }}<br>
{{ config('shop.address.street') }}, {{ config('shop.address.postal_code') }} {{ config('shop.address.city') }}
</x-mail::message>
