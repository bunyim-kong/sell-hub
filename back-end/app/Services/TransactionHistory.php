<?php

namespace App\Services;

use App\Support\BusinessDate;
use App\Support\Money;
use App\Support\Search;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class TransactionHistory
{
    public function paginate(array $filters, ?int $staffId = null): LengthAwarePaginator
    {
        $type = $filters['type'] ?? null;

        if ($staffId !== null && $type === 'stock_in') {
            abort(403, 'Stock receipt history is available to admins.');
        }

        $query = match (true) {
            $type === 'stock_in' => $this->receipts($filters),
            $staffId !== null, $type === 'sale' => $this->sales($filters, $staffId),
            default => $this->sales($filters)->unionAll($this->receipts($filters)),
        };

        return DB::query()->fromSub($query, 'transactions')
            ->orderByDesc('occurred_at')->orderBy('type')->orderByDesc('id')
            ->paginate(25)->withQueryString()
            ->through(function (object $row): object {
                $row->total = $row->total === null ? null : Money::decimal(Money::cents($row->total));
                $row->occurred_at = CarbonImmutable::parse($row->occurred_at, 'UTC')->toIso8601String();

                return $row;
            });
    }

    private function sales(array $filters, ?int $staffId = null): Builder
    {
        $query = DB::table('sale_items')->join('sales', 'sale_items.sale_id', '=', 'sales.id')
            ->selectRaw("'sale' AS type, NULL AS receipt_kind")
            ->addSelect([
                'sale_items.id', 'sales.reference', 'sales.sold_at as occurred_at',
                'sale_items.product_code_snapshot as product_code', 'sale_items.product_name_snapshot as product_name',
                'sale_items.product_name_km_snapshot as product_name_km',
                'sale_items.quantity', 'sale_items.line_total as total', 'sales.note', 'sales.invoice_number',
            ]);

        if ($staffId !== null) {
            $query->where('sales.user_id', $staffId);
        }

        return $this->filter($query, $filters, 'sales.sold_at', 'sale_items', ['sales.reference', 'sales.invoice_number']);
    }

    private function receipts(array $filters): Builder
    {
        $query = DB::table('stock_receipts')->selectRaw("'stock_in' AS type, kind AS receipt_kind")
            ->addSelect([
                'id', 'reference', 'received_at as occurred_at', 'product_code_snapshot as product_code',
                'product_name_snapshot as product_name', 'product_name_km_snapshot as product_name_km', 'quantity', 'total', 'note',
            ])->selectRaw('NULL AS invoice_number');

        return $this->filter($query, $filters, 'received_at', 'stock_receipts', ['reference']);
    }

    private function filter(Builder $query, array $filters, string $date, string $items, array $references): Builder
    {
        if (isset($filters['from'])) {
            $query->where($date, '>=', BusinessDate::day($filters['from'])->utc());
        }

        if (isset($filters['to'])) {
            $query->where($date, '<', BusinessDate::day($filters['to'])->addDay()->utc());
        }

        if (isset($filters['q'])) {
            Search::contains($query, [
                ...$references, "$items.product_code_snapshot", "$items.product_name_snapshot", "$items.product_name_km_snapshot",
            ], $filters['q']);
        }

        return $query;
    }
}
