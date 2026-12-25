<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductIndexRequest;
use App\Models\Product;
use App\Support\Money;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class AdminInventoryController extends Controller
{
    public function index(ProductIndexRequest $request): JsonResponse
    {
        $products = Product::query()->where('is_active', true)->filterInventory($request->validated())
            ->withSum('receipts as received_units', 'quantity')
            ->withSum('receipts as received_cents', DB::raw(Money::centsExpression('stock_receipts.total')))
            ->withExists(['receipts as has_unpriced_receipts' => fn ($receipts) => $receipts->whereNull('unit_cost')])
            ->orderBy('name')->orderBy('id')->paginate(25)->withQueryString()
            ->through(function (Product $product): array {
                $units = (int) $product->received_units;
                $cost = BigDecimal::of((string) ($product->received_cents ?? 0))->withPointMovedLeft(2);
                $hasKnownCost = $units > 0 && ! $product->has_unpriced_receipts;
                $data = $product->makeHidden(['received_units', 'received_cents', 'has_unpriced_receipts'])->toArray();

                return $data + [
                    'average_unit_cost' => $hasKnownCost
                        ? (string) $cost->dividedBy($units, 4, RoundingMode::HalfUp)
                        : null,
                    'stock_value' => match (true) {
                        $product->stock_quantity === 0 => '0.00',
                        ! $hasKnownCost => null,
                        default => (string) $cost->multipliedBy($product->stock_quantity)
                            ->dividedBy($units, 2, RoundingMode::HalfUp),
                    },
                ];
            });

        return response()->json($products);
    }
}
