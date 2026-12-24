<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\AdminProductResource;
use App\Models\Category;
use App\Models\Order;
use App\Models\SalesGoal;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StatsController extends Controller
{
    private const array PERIODS = ['day', 'week', 'month'];

    /** Days of the month shown together. */
    private const array MONTH_BUCKETS = ['1-7' => 7, '8-14' => 14, '15-21' => 21, '22-28' => 28, '29-31' => 31];

    public function sales(Request $request): JsonResponse
    {
        $period = $request->validate(['period' => ['nullable', Rule::in(self::PERIODS)]])['period'] ?? 'day';
        $now = CarbonImmutable::now(config('shop.timezone'));

        [$start, $previousStart] = match ($period) {
            'day' => [$now->startOfDay(), $now->subDay()->startOfDay()],
            'week' => [$now->startOfWeek(), $now->subWeek()->startOfWeek()],
            'month' => [$now->startOfMonth(), $now->subMonthNoOverflow()->startOfMonth()],
        };

        $current = $this->totals($period, $start, $start->add(1, $period));
        $previous = $this->totals($period, $previousStart, $start);

        return response()->json(['data' => [
            'period' => $period,
            'buckets' => array_map(fn (string $key): array => [
                'key' => $key,
                'current_cents' => $current[$key] ?? 0,
                'previous_cents' => $previous[$key] ?? 0,
            ], $this->keys($period)),
            'goal_cents' => SalesGoal::where('period', $period)->value('goal_cents'),
            'by_category' => $this->byCategory($start),
        ]]);
    }

    public function updateGoal(Request $request): JsonResponse
    {
        $data = $request->validate([
            'period' => ['required', Rule::in(self::PERIODS)],
            'goal_cents' => ['required', 'integer', 'min:0', 'max:4000000000'],
        ]);

        SalesGoal::updateOrCreate(['period' => $data['period']], ['goal_cents' => $data['goal_cents']]);

        return response()->json(['data' => $data]);
    }

    /**
     * @return list<string>
     */
    private function keys(string $period): array
    {
        return array_map(strval(...), match ($period) {
            'day' => range(0, 23),
            'week' => range(1, 7),
            'month' => array_keys(self::MONTH_BUCKETS),
        });
    }

    /**
     * Grouped in PHP because the hour and day depend on the shop's time zone, not on UTC.
     *
     * @return array<string, int>
     */
    private function totals(string $period, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $totals = [];

        foreach (Order::query()->sold()->where('paid_at', '>=', $from->utc())->where('paid_at', '<', $to->utc())->get(['paid_at', 'total_cents']) as $order) {
            $at = $order->paid_at->setTimezone(config('shop.timezone'));
            $key = match ($period) {
                'day' => (string) $at->hour,
                'week' => (string) $at->isoWeekday(),
                'month' => (string) array_find_key(self::MONTH_BUCKETS, fn (int $last): bool => $at->day <= $last),
            };
            $totals[$key] = ($totals[$key] ?? 0) + $order->total_cents;
        }

        return $totals;
    }

    /**
     * @return list<array{name: ?array<string, ?string>, total_cents: int}>
     */
    private function byCategory(CarbonImmutable $from): array
    {
        $totals = Order::query()->sold()->where('paid_at', '>=', $from->utc())
            ->join('order_items', 'order_items.order_id', '=', 'orders.id')
            ->leftJoin('products', 'products.id', '=', 'order_items.product_id')
            ->groupBy('products.category_id')
            ->select('products.category_id', DB::raw('sum(order_items.unit_price_cents * order_items.quantity) as total'))
            ->orderByDesc('total')->toBase()->get();

        $categories = Category::findMany($totals->pluck('category_id')->filter())->keyBy('id');

        return $totals->map(fn (object $row): array => [
            'name' => $row->category_id ? AdminProductResource::texts($categories[$row->category_id]->name) : null,
            'total_cents' => (int) $row->total,
        ])->all();
    }
}
