<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreStockReceiptRequest;
use App\Services\ReceiveStock;
use Illuminate\Http\JsonResponse;

class AdminStockReceiptController extends Controller
{
    public function store(StoreStockReceiptRequest $request, ReceiveStock $receive): JsonResponse
    {
        $receipt = $receive($request->user(), $request->validated());

        return response()->json(['data' => $receipt], $receipt->wasRecentlyCreated ? 201 : 200);
    }
}
