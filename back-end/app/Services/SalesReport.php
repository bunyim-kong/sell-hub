<?php

namespace App\Services;

use App\Models\Product;
use App\Support\BusinessDate;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class SalesReport
{
    public function dashboard(?int $staffId, CarbonImmutable $day, CarbonImmutable $month): array
    {
        $today = BusinessDate::today();

        $inventory = Product::query()->where('is_active', true)
            ->selectRaw('COUNT(*) AS products, COALESCE(SUM(stock_quantity), 0) AS units')
            ->selectRaw('COUNT(CASE WHEN stock_quantity <= reorder_point THEN 1 END) AS reorder')
            ->first();

        $alerts = Product::query()->where('is_active', true)->needsReorder()
            ->orderByRaw('CASE WHEN stock_quantity = 0 THEN 0 ELSE 1 END')->orderBy('name')->orderBy('id')
            ->limit(5)->get(['id', 'code', 'name', 'name_km', 'stock_quantity', 'reorder_point']);

        $todaySales = $this->salesSummary($this->salesBetween($today, $today->addDay(), $staffId));
        $daySales = $today->isSameDay($day)
            ? $todaySales
            : $this->salesSummary($this->salesBetween($day, $day->addDay(), $staffId));
        $monthSales = $this->salesBetween($month, $month->addMonth(), $staffId);
        $allTime = $this->salesTotals($this->salesQuery($staffId)
            ->where('sales.sold_at', '<', $today->addDay()->utc()))->first();

        return [
            'date' => $today->toDateString(),
            'products' => (int) $inventory->products,
            'units_in_stock' => (int) $inventory->units,
            'low_or_out_of_stock' => (int) $inventory->reorder,
            'sales_today' => $todaySales,
            'sales' => $this->salesPeriod($day, $month, $daySales, $monthSales) + [
                'all_time_sales' => [
                    'total' => Money::decimal((int) $allTime->cents),
                    'count' => (int) $allTime->sale_count,
                ],
            ],
            'stock_alerts' => $alerts,
        ];
    }

    public function report(CarbonImmutable $day, CarbonImmutable $month): array
    {
        $sales = $this->salesBetween($month, $month->addMonth());
        $daySales = $this->salesSummary($this->salesBetween($day, $day->addDay()));

        $receipts = DB::table('stock_receipts')
            ->where('kind', 'purchase')
            ->where('received_at', '>=', $month->utc())->where('received_at', '<', $month->addMonth()->utc());
        $cost = Money::centsExpression('stock_receipts.total');
        $purchases = $receipts->selectRaw("COALESCE(SUM($cost), 0) AS cents, COALESCE(SUM(quantity), 0) AS units")->first();

        $lineTotal = Money::centsExpression('sale_items.line_total');
        $bestSellers = (clone $sales)->join('sale_items', 'sales.id', '=', 'sale_items.sale_id')
            ->join('products', 'sale_items.product_id', '=', 'products.id')
            ->selectRaw('sale_items.product_id, products.name, SUM(sale_items.quantity) AS units')
            ->selectRaw("SUM($lineTotal) AS cents")
            ->groupBy('sale_items.product_id', 'products.name')->orderByDesc('units')->orderBy('sale_items.product_id')->limit(5)->get()
            ->map(fn (object $row) => [
                'product_id' => $row->product_id,
                'name' => $row->name,
                'units' => (int) $row->units,
                'total' => Money::decimal((int) $row->cents),
            ]);

        return $this->salesPeriod($day, $month, $daySales, $sales) + [
            'month_purchases' => ['total' => Money::decimal((int) $purchases->cents), 'units' => (int) $purchases->units],
            'best_sellers' => $bestSellers,
        ];
    }

    private function salesPeriod(CarbonImmutable $day, CarbonImmutable $month, array $daySales, Builder $monthSales): array
    {
        $money = Money::centsExpression('sales.total');
        $offset = $month->format('P');
        $dayExpression = DB::getDriverName() === 'sqlite'
            ? "date(sales.sold_at, '$offset')"
            : "date(convert_tz(sales.sold_at, '+00:00', '$offset'))";
        $dailySales = (clone $monthSales)->selectRaw("$dayExpression AS local_date, SUM($money) AS cents")
            ->groupBy('local_date')->pluck('cents', 'local_date');

        $series = [];
        for ($date = $month; $date->isSameMonth($month); $date = $date->addDay()) {
            $key = $date->toDateString();
            $series[] = ['date' => $key, 'total' => Money::decimal((int) ($dailySales[$key] ?? 0))];
        }

        return [
            'date' => $day->toDateString(),
            'month' => $month->format('Y-m'),
            'day_sales' => $daySales,
            'month_sales' => $this->salesSummary($monthSales),
            'daily_sales' => $series,
        ];
    }

    private function salesBetween(CarbonImmutable $start, CarbonImmutable $end, ?int $staffId = null): Builder
    {
        return $this->salesQuery($staffId)
            ->where('sales.sold_at', '>=', $start->utc())->where('sales.sold_at', '<', $end->utc());
    }

    private function salesQuery(?int $staffId): Builder
    {
        return DB::table('sales')
            ->when($staffId !== null, fn (Builder $query) => $query->where('sales.user_id', $staffId));
    }

    private function salesTotals(Builder $sales): Builder
    {
        $money = Money::centsExpression('sales.total');

        return (clone $sales)->selectRaw("COUNT(*) AS sale_count, COALESCE(SUM($money), 0) AS cents");
    }

    private function salesSummary(Builder $sales): array
    {
        $units = (clone $sales)->join('sale_items', 'sales.id', '=', 'sale_items.sale_id')
            ->selectRaw('COALESCE(SUM(sale_items.quantity), 0)');
        $summary = $this->salesTotals($sales)->selectSub($units, 'units')->first();

        return [
            'total' => Money::decimal((int) $summary->cents),
            'count' => (int) $summary->sale_count,
            'units' => (int) $summary->units,
        ];
    }
}
