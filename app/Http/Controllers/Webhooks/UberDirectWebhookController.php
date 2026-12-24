<?php

namespace App\Http\Controllers\Webhooks;

use App\Http\Controllers\Controller;
use App\Services\Orders\OrderWorkflow;
use App\Services\Shipping\UberDirectCarrier;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class UberDirectWebhookController extends Controller
{
    public function __invoke(Request $request, OrderWorkflow $workflow): Response
    {
        $signature = $request->header('X-Uber-Signature') ?? $request->header('X-Postmates-Signature');
        abort_unless(UberDirectCarrier::isAuthentic($request->getContent(), $signature), 401);

        if ($update = UberDirectCarrier::readUpdate($request->json()->all())) {
            $workflow->applyCarrierUpdate('uber_direct', $update);
        }

        return response()->noContent();
    }
}
