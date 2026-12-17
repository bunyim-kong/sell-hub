<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\SalesPeriodRequest;
use App\Services\SalesReport;
use Illuminate\Http\JsonResponse;

class AdminReportController extends Controller
{
    public function show(SalesPeriodRequest $request, SalesReport $report): JsonResponse
    {
        return response()->json(['data' => $report->report(...$request->period())]);
    }
}
