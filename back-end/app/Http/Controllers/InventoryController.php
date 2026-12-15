<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProductIndexRequest;
use App\Models\Product;
use Illuminate\Http\JsonResponse;

class InventoryController extends Controller
{
    private const FIELDS = ['id', 'code', 'name', 'name_km', 'selling_price', 'stock_quantity', 'reorder_point'];

    public function index(ProductIndexRequest $request): JsonResponse
    {
        $products = Product::query()->where('is_active', true)->filterInventory($request->validated())
            ->orderBy('name')->orderBy('id')->paginate(25, self::FIELDS)->withQueryString();

        return response()->json($products);
    }

    public function reorder(ProductIndexRequest $request): JsonResponse
    {
        $products = Product::query()->where('is_active', true)->filterInventory($request->validated())
            ->needsReorder()->orderByRaw('CASE WHEN stock_quantity = 0 THEN 0 ELSE 1 END')
            ->orderBy('name')->orderBy('id')->paginate(25, self::FIELDS)->withQueryString();

        return response()->json($products);
    }
}
