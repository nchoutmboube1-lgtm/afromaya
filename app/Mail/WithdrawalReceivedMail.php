<?php

namespace App\Mail;

use App\Models\Withdrawal;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Receipt with content, date and time of the withdrawal, sent to the customer and the shop.
 */
class WithdrawalReceivedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Withdrawal $withdrawal) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.withdrawal.subject', ['number' => $this->withdrawal->order_number]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.withdrawal', with: [
            'receivedAt' => $this->withdrawal->created_at->setTimezone(config('shop.timezone'))->format('d.m.Y H:i'),
        ]);
    }
}
