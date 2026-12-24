<?php

namespace App\Jobs;

use App\Models\Delivery;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

/**
 * Carriers delete proof pictures after about 30 days, so the shop keeps its own copy.
 */
class StoreDeliveryProof implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [60, 300, 1800, 7200];

    public function __construct(
        private readonly Delivery $delivery,
        private readonly string $type,
        private readonly string $url,
    ) {}

    public function handle(): void
    {
        $image = Http::timeout(30)->get($this->url)->throw();
        $extension = str_contains($image->header('Content-Type'), 'png') ? 'png' : 'jpg';
        $path = "proofs/{$this->delivery->id}-{$this->delivery->external_id}.{$extension}";

        Storage::disk('local')->put($path, $image->body());
        $this->delivery->update(['proof_type' => $this->type, 'proof_path' => $path]);
    }
}
