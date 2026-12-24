<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PlaceOrderRequest;
use App\Http\Requests\QuoteRequest;
use App\Http\Resources\ProductResource;
use App\Services\Orders\CartLine;
use App\Services\Orders\CartPricer;
use App\Services\Orders\OrderPlacer;
use App\Services\Shipping\Address;
use App\Services\Shipping\DeliveryOption;
use App\Services\Shipping\DeliveryPlanner;
use Illuminate\Http\JsonResponse;

class CheckoutController extends Controller
{
    public function deliveryOptions(DeliveryPlanner $planner): JsonResponse
    {
        return response()->json([
            'data' => array_map(fn (DeliveryOption $option): array => $option->toArray(), $planner->options()),
        ]);
    }

    public function quote(QuoteRequest $request, CartPricer $pricer): JsonResponse
    {
        $data = $request->validated();
        $quote = $pricer->quote($data['items'], $data['delivery_option'] ?? null, Address::fromArray($data['address'] ?? null));

        return response()->json(['data' => [
            'items' => $quote->lines->map(fn (CartLine $line): array => [
                'product' => new ProductResource($line->product),
                'quantity' => $line->quantity,
                'total_cents' => $line->totalCents(),
            ]),
            'subtotal_cents' => $quote->subtotalCents(),
            'deposit_cents' => $quote->depositCents(),
            'delivery_cents' => $quote->selected?->priceCents,
            'total_cents' => $quote->totalCents(),
            'min_age' => $quote->parcel->minAge,
            'delivery_options' => array_map(fn (DeliveryOption $option): array => $option->toArray(), $quote->options),
            'problems' => $quote->problems,
        ]]);
    }

    public function store(PlaceOrderRequest $request, OrderPlacer $placer): JsonResponse
    {
        $order = $placer->place($request->orderData(), $request->user('sanctum'));

        return response()->json(['data' => [
            'number' => $order->number,
            'tracking_token' => $order->tracking_token,
            'payment_url' => $order->payment_url,
        ]], 201);
    }
}
