<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Withdrawal;
use Illuminate\Http\JsonResponse;

class WithdrawalController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Withdrawal::latest()->latest('id')->paginate(25));
    }
}
