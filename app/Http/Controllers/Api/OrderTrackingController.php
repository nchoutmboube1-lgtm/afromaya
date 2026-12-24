<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderTrackingController extends Controller
{
    public function show(Request $request, Order $order): OrderResource
    {
        $this->checkToken($request, $order);

        return new OrderResource($order->load(['items', 'events', 'feedback', 'delivery']));
    }

    public function feedback(Request $request, Order $order): JsonResponse
    {
        $this->checkToken($request, $order);
        abort_unless($order->status->isReceivedByCustomer(), 409, __('shop.feedback_too_early'));

        $data = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'issue' => ['nullable', 'string', 'max:100'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $feedback = $order->feedback()->firstOrCreate([], $data);
        abort_unless($feedback->wasRecentlyCreated, 409, __('shop.feedback_given'));

        return response()->json(['data' => $data], 201);
    }

    /**
     * Same answer for a wrong token and an unknown order, so numbers cannot be guessed.
     */
    private function checkToken(Request $request, Order $order): void
    {
        abort_unless(hash_equals($order->tracking_token, (string) $request->input('token')), 404);
    }
}
