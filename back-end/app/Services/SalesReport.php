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

        $receipts = $this->purchasesBetween($month, $month->addMonth());
        $purchases = $this->purchaseSummary($receipts);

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
            'month_purchases' => ['total' => $purchases['total'], 'units' => $purchases['units']],
            'best_sellers' => $bestSellers,
        ];
    }

    public function range(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $until = $end->addDay();
        $sales = $this->salesBetween($start, $until);
        $date = $this->localSaleDate($start);
        $dailySales = $this->salesTotals($sales)->selectRaw("$date AS local_date")
            ->groupBy('local_date')->get()->keyBy('local_date');

        $items = (clone $sales)->join('sale_items', 'sales.id', '=', 'sale_items.sale_id');
        $dailyUnits = (clone $items)->selectRaw("$date AS local_date, SUM(sale_items.quantity) AS units")
            ->groupBy('local_date')->pluck('units', 'local_date');

        $days = [];
        for ($day = $start; $day->lessThan($until); $day = $day->addDay()) {
            $key = $day->toDateString();
            $days[] = [
                'date' => $key,
                'total' => Money::decimal((int) ($dailySales[$key]->cents ?? 0)),
                'count' => (int) ($dailySales[$key]->sale_count ?? 0),
                'units' => (int) ($dailyUnits[$key] ?? 0),
            ];
        }

        $lineTotal = Money::centsExpression('sale_items.line_total');
        $products = $items->join('products', 'sale_items.product_id', '=', 'products.id')
            ->select('products.id', 'products.code', 'products.name', 'products.name_km')
            ->selectRaw("SUM(sale_items.quantity) AS units, SUM($lineTotal) AS cents")
            ->groupBy('products.id', 'products.code', 'products.name', 'products.name_km')
            ->orderByDesc('cents')->orderBy('products.id')->get()
            ->map(fn (object $row) => [
                'id' => (int) $row->id,
                'code' => $row->code,
                'name' => $row->name,
                'name_km' => $row->name_km,
                'units' => (int) $row->units,
                'total' => Money::decimal((int) $row->cents),
            ]);

        return [
            'start' => $start->toDateString(),
            'end' => $end->toDateString(),
            'sales' => [
                'total' => Money::decimal((int) $dailySales->sum('cents')),
                'count' => (int) $dailySales->sum('sale_count'),
                'units' => (int) $dailyUnits->sum(),
            ],
            'purchases' => $this->purchaseSummary($this->purchasesBetween($start, $until)),
            'daily_sales' => $days,
            'products' => $products,
        ];
    }

    public function purchaseRows(CarbonImmutable $start, CarbonImmutable $end): Builder
    {
        return $this->purchasesBetween($start, $end->addDay())
            ->select('reference', 'received_at', 'product_code_snapshot as code', 'product_name_snapshot as name',
                'product_name_km_snapshot as name_km', 'quantity', 'unit_cost', 'total')
            ->orderByDesc('received_at')->orderByDesc('id');
    }

    public function saleRows(CarbonImmutable $start, CarbonImmutable $end): Builder
    {
        return $this->salesBetween($start, $end->addDay())
            ->join('sale_items', 'sales.id', '=', 'sale_items.sale_id')
            ->select('sales.reference', 'sales.sold_at', 'sale_items.product_code_snapshot as code',
                'sale_items.product_name_snapshot as name', 'sale_items.product_name_km_snapshot as name_km',
                'sale_items.quantity', 'sale_items.unit_price', 'sale_items.line_total')
            ->orderBy('sales.sold_at')->orderBy('sales.id')->orderBy('sale_items.id');
    }

    private function purchasesBetween(CarbonImmutable $start, CarbonImmutable $end): Builder
    {
        return DB::table('stock_receipts')->where('kind', 'purchase')
            ->where('received_at', '>=', $start->utc())->where('received_at', '<', $end->utc());
    }

    private function purchaseSummary(Builder $receipts): array
    {
        $cost = Money::centsExpression('stock_receipts.total');
        $summary = $receipts->selectRaw("COALESCE(SUM($cost), 0) AS cents, COALESCE(SUM(quantity), 0) AS units, COUNT(*) AS receipt_count")->first();

        return [
            'total' => Money::decimal((int) $summary->cents),
            'units' => (int) $summary->units,
            'count' => (int) $summary->receipt_count,
        ];
    }

    private function localSaleDate(CarbonImmutable $day): string
    {
        $offset = $day->format('P');

        return DB::getDriverName() === 'sqlite'
            ? "date(sales.sold_at, '$offset')"
            : "date(convert_tz(sales.sold_at, '+00:00', '$offset'))";
    }

    private function salesPeriod(CarbonImmutable $day, CarbonImmutable $month, array $daySales, Builder $monthSales): array
    {
        $money = Money::centsExpression('sales.total');
        $dayExpression = $this->localSaleDate($month);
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
