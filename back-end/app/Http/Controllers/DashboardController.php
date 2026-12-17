<?php

namespace App\Http\Controllers;

use App\Http\Requests\SalesPeriodRequest;
use App\Services\SalesReport;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function show(SalesPeriodRequest $request, SalesReport $report): JsonResponse
    {
        return response()->json(['data' => $report->dashboard($request->user()->getKey(), ...$request->period())]);
    }
}
