<?php

namespace App\Mail;

use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderStatusMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Order $order,
        public readonly OrderStatus $status,
    ) {}

    /**
     * An order cancelled before payment needs no email.
     */
    public static function isSentFor(Order $order): bool
    {
        return match ($order->status) {
            OrderStatus::Received, OrderStatus::Ready, OrderStatus::OnTheWay,
            OrderStatus::Delivered, OrderStatus::DeliveryFailed => true,
            OrderStatus::Cancelled => $order->paid_at !== null,
            default => false,
        };
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __("mail.{$this->status->value}.subject", ['number' => $this->order->number]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.order-status', with: [
            'items' => $this->status === OrderStatus::Received ? $this->order->items : collect(),
            'asksFeedback' => $this->status->isReceivedByCustomer(),
        ]);
    }
}
