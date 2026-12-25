<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProductIndexRequest;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

    public function availability(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'ids' => ['required', 'array', 'list', 'min:1', 'max:100'],
            'ids.*' => ['required', 'integer', 'min:1'],
        ]);

        $fields = ['id', 'stock_quantity', 'selling_price'];
        $products = Product::query()->where('is_active', true)->whereIntegerInRaw('id', $filters['ids'])
            ->get($fields)->map(fn (Product $product): array => $product->only($fields));

        return response()->json(['data' => $products]);
    }
}
