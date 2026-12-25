<?php

namespace App\Models;

use App\Support\Search;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['code', 'name', 'name_km', 'unit_cost', 'selling_price', 'reorder_point'])]
class Product extends Model
{
    protected $appends = ['stock_status'];

    public function receipts(): HasMany
    {
        return $this->hasMany(StockReceipt::class);
    }

    public function scopeNeedsReorder(Builder $query): Builder
    {
        return $query->whereColumn('stock_quantity', '<=', 'reorder_point');
    }

    public function scopeFilterInventory(Builder $query, array $filters): Builder
    {
        if (isset($filters['q'])) {
            Search::contains($query, ['code', 'name', 'name_km'], $filters['q']);
        }

        return match ($filters['status'] ?? null) {
            'out_of_stock' => $query->where('stock_quantity', 0),
            'low_stock' => $query->where('stock_quantity', '>', 0)->needsReorder(),
            'in_stock' => $query->where('stock_quantity', '>', 0)
                ->where(fn (Builder $stock) => $stock->whereNull('reorder_point')
                    ->orWhereColumn('stock_quantity', '>', 'reorder_point')),
            default => $query,
        };
    }

    protected function casts(): array
    {
        return [
            'unit_cost' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'stock_quantity' => 'integer',
            'reorder_point' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    protected function stockStatus(): Attribute
    {
        return Attribute::get(fn (): string => match (true) {
            $this->stock_quantity === 0 => 'out_of_stock',
            $this->reorder_point !== null && $this->stock_quantity <= $this->reorder_point => 'low_stock',
            default => 'in_stock',
        });
    }
}
