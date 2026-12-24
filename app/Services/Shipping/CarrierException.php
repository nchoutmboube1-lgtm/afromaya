<?php

namespace App\Services\Shipping;

use RuntimeException;

/**
 * "reason" is a key of lang/{locale}/delivery.php, so it can be shown to the customer.
 */
class CarrierException extends RuntimeException
{
    public function __construct(public readonly string $reason, string $detail = '')
    {
        parent::__construct($detail ?: $reason);
    }
}
