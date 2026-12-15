<?php

namespace App\Http\Controllers;

use App\Http\Requests\TransactionIndexRequest;
use App\Services\TransactionHistory;
use Illuminate\Http\JsonResponse;

class TransactionController extends Controller
{
    public function index(TransactionIndexRequest $request, TransactionHistory $history): JsonResponse
    {
        return response()->json($history->paginate($request->validated(), $request->user()->getKey()));
    }
}
