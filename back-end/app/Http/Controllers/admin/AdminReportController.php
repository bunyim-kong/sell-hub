<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Services\SalesReport;
use App\Support\BusinessDate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminReportController extends Controller
{
    public function show(Request $request, SalesReport $report): JsonResponse
    {
        $filters = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'month' => ['nullable', 'date_format:Y-m'],
        ]);

        $date = isset($filters['date']) ? BusinessDate::day($filters['date']) : BusinessDate::today();
        $month = isset($filters['month']) ? BusinessDate::day($filters['month'].'-01') : $date->startOfMonth();

        return response()->json(['data' => $report->report($date, $month)]);
    }
}
