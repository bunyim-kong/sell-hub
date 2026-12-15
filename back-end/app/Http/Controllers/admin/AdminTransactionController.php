<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\TransactionIndexRequest;
use App\Services\TransactionHistory;
use Illuminate\Http\JsonResponse;

class AdminTransactionController extends Controller
{
    public function index(TransactionIndexRequest $request, TransactionHistory $history): JsonResponse
    {
        return response()->json($history->paginate($request->validated()));
    }
}
