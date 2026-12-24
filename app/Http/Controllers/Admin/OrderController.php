<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\Permission;
use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\AdminOrderResource;
use App\Models\Order;
use App\Services\Orders\OrderWorkflow;
use App\Services\Shipping\CarrierException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrderController extends Controller
{
    /** What someone who only prepares parcels may read. */
    private const array PREPARATION_STATUSES = [
        OrderStatus::Received, OrderStatus::Preparing, OrderStatus::Prepared, OrderStatus::Ready,
        OrderStatus::HandedOver, OrderStatus::OnTheWay, OrderStatus::DeliveryFailed,
    ];

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(OrderStatus::class)],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $orders = $this->visible()->when($filters['q'] ?? null, function (Builder $query, string $terms): void {
            $like = '%'.addcslashes($terms, '%_\\').'%';
            $query->where(fn (Builder $q) => $q->whereLike('number', $like)
                ->orWhereLike('customer_name', $like)->orWhereLike('postal_code', $like));
        });

        $counts = (clone $orders)->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return AdminOrderResource::collection(
            $orders->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
                ->with('delivery')->withSum('items', 'quantity')->latest()->latest('id')
                ->paginate($filters['per_page'] ?? 25)->withQueryString(),
        )->additional(['meta' => ['status_counts' => (object) $counts->all()]]);
    }

    public function show(string $number): AdminOrderResource
    {
        return $this->present($this->find($number));
    }

    public function transition(Request $request, string $number, OrderWorkflow $workflow): AdminOrderResource
    {
        $data = $request->validate([
            'to' => ['required', Rule::enum(OrderStatus::class)],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $to = OrderStatus::from($data['to']);
        $order = $this->find($number);

        if ($to === OrderStatus::Cancelled) {
            Gate::authorize(Permission::ManageOrders->value);
        }

        $this->withCarrier(fn () => $workflow->transition($order, $to, $request->user(), $data['note'] ?? null));

        return $this->present($order);
    }

    public function book(string $number, OrderWorkflow $workflow): AdminOrderResource
    {
        $order = $this->find($number);
        $this->withCarrier(fn () => $workflow->book($order));

        return $this->present($order);
    }

    public function label(string $number): StreamedResponse
    {
        return $this->file($this->find($number)->delivery?->label_path);
    }

    public function proof(string $number): StreamedResponse
    {
        return $this->file($this->find($number)->delivery?->proof_path);
    }

    /**
     * @return Builder<Order>
     */
    private function visible(): Builder
    {
        return Order::query()->when(
            Gate::denies(Permission::ViewSales->value),
            fn (Builder $query) => $query->whereIn('status', self::PREPARATION_STATUSES),
        );
    }

    private function find(string $number): Order
    {
        return $this->visible()->where('number', $number)->firstOrFail();
    }

    private function present(Order $order): AdminOrderResource
    {
        return new AdminOrderResource($order->load(['items.product.images', 'events', 'delivery', 'feedback']));
    }

    private function file(?string $path): StreamedResponse
    {
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path);
    }

    private function withCarrier(callable $action): void
    {
        try {
            $action();
        } catch (CarrierException $exception) {
            Log::error('Carrier request failed', ['error' => $exception->getMessage()]);
            abort(502, __("delivery.reasons.{$exception->reason}"));
        }
    }
}
