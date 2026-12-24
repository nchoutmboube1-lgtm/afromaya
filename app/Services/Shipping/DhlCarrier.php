<?php

namespace App\Services\Shipping;

use App\Enums\OrderStatus;
use App\Models\Delivery;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * DHL "Parcel DE Shipping" v2 for labels and "Shipment Tracking - Unified" for statuses.
 * Written from DHL's API description, still to be tried with a sandbox account.
 */
class DhlCarrier implements Carrier
{
    private const string PROFILE = 'STANDARD_GRUPPENPROFIL';

    public static function rate(Parcel $parcel): int
    {
        $config = config('delivery.dhl');

        if ($parcel->longestSideMm > $config['max_side_mm']) {
            throw new CarrierException('too_big');
        }

        foreach ($config['rates'] as $maxWeight => $cents) {
            if ($parcel->weightGrams <= $maxWeight) {
                return $cents + ($parcel->minAge ? $config['age_check_cents'] : 0);
            }
        }

        throw new CarrierException('too_big');
    }

    public function quote(Address $to, Parcel $parcel, CarbonImmutable $collectionAt): int
    {
        return self::rate($parcel);
    }

    public function book(Order $order, Parcel $parcel): Booking
    {
        $shop = config('shop');

        $response = $this->send('post', 'shipping/v2/orders', [
            'profile' => self::PROFILE,
            'shipments' => [array_filter([
                'product' => 'V01PAK',
                'billingNumber' => config('delivery.dhl.billing_number'),
                'refNo' => $order->number,
                'shipper' => [
                    'name1' => $shop['name'],
                    'addressStreet' => $shop['address']['street'],
                    'postalCode' => $shop['address']['postal_code'],
                    'city' => $shop['address']['city'],
                    'country' => 'DEU',
                    'email' => $shop['email'],
                ],
                'consignee' => [
                    'name1' => $order->customer_name,
                    'addressStreet' => $order->street,
                    'postalCode' => $order->postal_code,
                    'city' => $order->city,
                    'country' => 'DEU',
                    'email' => $order->email,
                ],
                'details' => ['weight' => ['uom' => 'g', 'value' => $parcel->weightGrams]],
                'services' => $order->min_age ? ['visualCheckOfAge' => $order->min_age > 16 ? 'A18' : 'A16'] : null,
            ])],
        ]);

        $number = $response->json('items.0.shipmentNo')
            ?? throw new CarrierException('unavailable', 'DHL returned no shipment number');
        $label = $response->json('items.0.label.b64');

        return new Booking(
            externalId: $number,
            trackingUrl: "https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode={$number}",
            labelPdf: $label ? base64_decode($label) : null,
        );
    }

    public function cancel(Delivery $delivery): void
    {
        $this->send('delete', 'shipping/v2/orders?'.http_build_query([
            'profile' => self::PROFILE,
            'shipment' => $delivery->external_id,
        ]));
    }

    public function track(Delivery $delivery): ?CarrierUpdate
    {
        $shipment = Http::withHeaders(['DHL-API-Key' => config('delivery.dhl.api_key')])
            ->timeout(10)
            ->get(config('delivery.dhl.tracking_url'), ['trackingNumber' => $delivery->external_id, 'service' => 'parcel-de'])
            ->throw()
            ->json('shipments.0');

        $status = match (data_get($shipment, 'status.statusCode')) {
            'transit' => OrderStatus::OnTheWay,
            'delivered' => OrderStatus::Delivered,
            'failure' => OrderStatus::DeliveryFailed,
            default => null,
        };

        return $status ? new CarrierUpdate($delivery->external_id, $status, data_get($shipment, 'status.description')) : null;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function send(string $method, string $path, array $data = []): Response
    {
        try {
            $response = $this->client()->{$method}($path, $data);
        } catch (ConnectionException $exception) {
            throw new CarrierException('unavailable', $exception->getMessage());
        }

        if (! $response->successful()) {
            throw new CarrierException('unavailable', "DHL {$response->status()}: {$response->body()}");
        }

        return $response;
    }

    private function client(): PendingRequest
    {
        return Http::baseUrl(config('delivery.dhl.base_url'))->withToken($this->token())->timeout(20);
    }

    private function token(): string
    {
        $config = config('delivery.dhl');

        return Cache::remember('dhl-token', now()->addMinutes(20), function () use ($config): string {
            $response = Http::asForm()->timeout(10)->post("{$config['base_url']}/account/auth/ropc/v1/token", [
                'grant_type' => 'password',
                'username' => $config['username'],
                'password' => $config['password'],
                'client_id' => $config['api_key'],
                'client_secret' => $config['api_secret'],
            ]);

            return $response->json('access_token')
                ?? throw new CarrierException('unavailable', "DHL login refused ({$response->status()})");
        });
    }
}
