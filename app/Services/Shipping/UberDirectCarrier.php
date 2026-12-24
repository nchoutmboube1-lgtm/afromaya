<?php

namespace App\Services\Shipping;

use App\Enums\OrderStatus;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderItem;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * https://developer.uber.com/docs/deliveries/get-started
 * Written from the public documentation, still to be tried with a sandbox account.
 */
class UberDirectCarrier implements Carrier
{
    public static function checkLimits(Parcel $parcel): void
    {
        if ($parcel->weightGrams > config('delivery.uber_direct.max_weight_g')
            || $parcel->longestSideMm > config('delivery.uber_direct.max_side_mm')) {
            throw new CarrierException('too_big');
        }
    }

    public function quote(Address $to, Parcel $parcel, CarbonImmutable $collectionAt): int
    {
        self::checkLimits($parcel);

        $key = 'uber-quote:'.sha1(serialize([$to, $collectionAt->timestamp]));

        return Cache::remember($key, now()->addMinutes(10), function () use ($to, $collectionAt): int {
            $response = $this->send('delivery_quotes', [
                'pickup_address' => $this->address($this->shop()),
                'dropoff_address' => $this->address($to),
                'pickup_ready_dt' => $collectionAt->utc()->toIso8601ZuluString(),
            ]);

            return (int) $response->json('fee');
        });
    }

    public function book(Order $order, Parcel $parcel): Booking
    {
        $verification = ['picture' => true];

        if ($order->min_age) {
            $verification = ['identification' => ['min_age' => $order->min_age]];
        }

        $response = $this->send('deliveries', array_filter([
            'pickup_name' => config('shop.name'),
            'pickup_address' => $this->address($this->shop()),
            'pickup_phone_number' => config('shop.phone'),
            'dropoff_name' => $order->customer_name,
            'dropoff_address' => $this->address(new Address($order->street, $order->postal_code, $order->city)),
            'dropoff_phone_number' => $this->internationalPhone($order->phone),
            'dropoff_notes' => $order->note,
            'dropoff_verification' => $verification,
            'manifest_items' => $order->items->map(fn (OrderItem $item): array => [
                'name' => $item->name,
                'quantity' => $item->quantity,
                'weight' => $item->weight_g,
            ])->all(),
            'manifest_total_value' => $order->subtotal_cents,
            'pickup_ready_dt' => max($order->collection_at, now())->utc()->toIso8601ZuluString(),
            'external_id' => $order->number,
        ]));

        return new Booking(
            externalId: $response->json('id'),
            trackingUrl: $response->json('tracking_url'),
            costCents: $response->json('fee'),
        );
    }

    public function cancel(Delivery $delivery): void
    {
        $this->send("deliveries/{$delivery->external_id}/cancel", []);
    }

    public static function isAuthentic(string $body, ?string $signature): bool
    {
        $key = config('delivery.uber_direct.webhook_key');

        return $key && $signature && hash_equals(hash_hmac('sha256', $body, $key), strtolower($signature));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function readUpdate(array $payload): ?CarrierUpdate
    {
        if (($payload['kind'] ?? null) !== 'event.delivery_status' || empty($payload['delivery_id'])) {
            return null;
        }

        $proof = data_get($payload, 'data.dropoff.verification', []);
        $picture = data_get($proof, 'picture.image_url');
        $signature = data_get($proof, 'signature_proof.image_url') ?? data_get($proof, 'signature.image_url');

        return new CarrierUpdate(
            externalId: $payload['delivery_id'],
            status: match ($payload['status'] ?? data_get($payload, 'data.status')) {
                'pickup_complete' => OrderStatus::HandedOver,
                'dropoff' => OrderStatus::OnTheWay,
                'delivered' => OrderStatus::Delivered,
                'canceled', 'returned' => OrderStatus::DeliveryFailed,
                default => null,
            },
            note: data_get($payload, 'data.undeliverable_reason') ?: null,
            proofType: $picture ? 'picture' : ($signature ? 'signature' : null),
            proofUrl: $picture ?? $signature,
            signerName: data_get($proof, 'signature_proof.signer_name'),
            ageVerified: data_get($proof, 'identification.min_age_verified'),
        );
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function send(string $path, array $data): Response
    {
        try {
            $response = $this->client()->post($path, $data);
        } catch (ConnectionException $exception) {
            throw new CarrierException('unavailable', $exception->getMessage());
        }

        if ($response->successful()) {
            return $response;
        }

        $code = (string) $response->json('code');

        throw new CarrierException(
            match (true) {
                str_starts_with($code, 'address_undeliverable') => 'out_of_area',
                $code === 'unknown_location' => 'unknown_address',
                default => 'unavailable',
            },
            "Uber Direct {$response->status()} {$code}: {$response->json('message')}",
        );
    }

    private function client(): PendingRequest
    {
        $config = config('delivery.uber_direct');

        return Http::baseUrl("{$config['base_url']}/customers/{$config['customer_id']}")
            ->withToken($this->token())
            ->timeout(10);
    }

    private function token(): string
    {
        $config = config('delivery.uber_direct');

        return Cache::remember('uber-direct-token', now()->addDays(20), function () use ($config): string {
            $response = Http::asForm()->timeout(10)->post($config['auth_url'], [
                'client_id' => $config['client_id'],
                'client_secret' => $config['client_secret'],
                'grant_type' => 'client_credentials',
                'scope' => 'eats.deliveries',
            ]);

            return $response->json('access_token')
                ?? throw new CarrierException('unavailable', "Uber Direct login refused ({$response->status()})");
        });
    }

    private function shop(): Address
    {
        return Address::fromArray(config('shop.address'));
    }

    private function address(Address $address): string
    {
        return json_encode([
            'street_address' => [$address->street],
            'city' => $address->city,
            'zip_code' => $address->postalCode,
            'country' => 'DE',
        ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    private function internationalPhone(string $phone): string
    {
        $digits = preg_replace('/[^\d+]/', '', $phone);

        return match (true) {
            str_starts_with($digits, '+') => $digits,
            str_starts_with($digits, '00') => '+'.substr($digits, 2),
            default => '+49'.ltrim($digits, '0'),
        };
    }
}
