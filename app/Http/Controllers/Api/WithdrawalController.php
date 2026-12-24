<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\WithdrawalReceivedMail;
use App\Models\Order;
use App\Models\Withdrawal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class WithdrawalController extends Controller
{
    /**
     * Accepted even when the order number is unknown: the declaration must never be refused.
     * The answer does not say whether the order exists.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'order_number' => ['required', 'string', 'max:40'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $withdrawal = Withdrawal::create([
            ...$data,
            'locale' => app()->getLocale(),
            'order_id' => Order::where('number', $data['order_number'])->where('email', $data['email'])->value('id'),
        ]);

        Mail::to($withdrawal->email)->bcc(config('shop.email'))
            ->locale($withdrawal->locale)->queue(new WithdrawalReceivedMail($withdrawal));

        return response()->json(['data' => ['received_at' => $withdrawal->created_at]], 201);
    }
}
