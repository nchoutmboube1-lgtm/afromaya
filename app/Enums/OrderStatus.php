<?php

namespace App\Enums;

enum OrderStatus: string
{
    case PendingPayment = 'pending_payment';
    case Received = 'received';
    case Preparing = 'preparing';
    case Prepared = 'prepared';
    case HandedOver = 'handed_over';
    case OnTheWay = 'on_the_way';
    case Delivered = 'delivered';
    case Ready = 'ready';
    case Collected = 'collected';
    case DeliveryFailed = 'delivery_failed';
    case Cancelled = 'cancelled';

    /**
     * Statuses a member of staff may set next. Payment is confirmed by the payment provider only.
     *
     * @return list<self>
     */
    public function nextForStaff(bool $isPickup): array
    {
        return match ($this) {
            self::PendingPayment => [self::Cancelled],
            self::Received => [self::Preparing, $isPickup ? self::Ready : self::Prepared, self::Cancelled],
            self::Preparing => [$isPickup ? self::Ready : self::Prepared, self::Cancelled],
            self::Prepared => [self::HandedOver, self::Cancelled],
            self::HandedOver => [self::OnTheWay, self::Delivered, self::DeliveryFailed],
            self::OnTheWay => [self::Delivered, self::DeliveryFailed],
            self::Ready => [self::Collected, self::Cancelled],
            self::DeliveryFailed => [self::Prepared, self::Delivered, self::Cancelled],
            self::Delivered, self::Collected, self::Cancelled => [],
        };
    }

    /**
     * Carrier messages can arrive late or in the wrong order, so they may only move an order forward.
     */
    public function acceptsFromCarrier(self $to): bool
    {
        $progress = [
            self::Received->value => 1,
            self::Preparing->value => 2,
            self::Prepared->value => 3,
            self::HandedOver->value => 4,
            self::OnTheWay->value => 5,
            self::DeliveryFailed->value => 6,
            self::Delivered->value => 7,
        ];

        return isset($progress[$this->value], $progress[$to->value])
            && $progress[$to->value] > $progress[$this->value];
    }

    public function isFinished(): bool
    {
        return in_array($this, [self::Delivered, self::Collected, self::Cancelled], true);
    }

    public function isReceivedByCustomer(): bool
    {
        return in_array($this, [self::Delivered, self::Collected], true);
    }
}
