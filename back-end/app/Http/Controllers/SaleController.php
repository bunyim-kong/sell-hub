<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSaleRequest;
use App\Models\Sale;
use App\Services\RecordSale;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SaleController extends Controller
{
    public function store(StoreSaleRequest $request, RecordSale $record): JsonResponse
    {
        $sale = $record($request->user(), $request->validated());

        return response()->json(['data' => $sale->load('items')], $sale->wasRecentlyCreated ? 201 : 200)
            ->header('Location', route('sales.show', $sale->reference));
    }

    public function show(Request $request, string $reference): JsonResponse
    {
        $sale = Sale::query()->with('items')->where('reference', $reference)
            ->when($request->user()->role !== 'admin', fn ($query) => $query->where('user_id', $request->user()->getKey()))
            ->firstOrFail();

        return response()->json(['data' => $sale]);
    }
}
