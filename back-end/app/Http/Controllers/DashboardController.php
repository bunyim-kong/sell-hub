<?php

namespace App\Http\Controllers;

use App\Services\SalesReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function show(Request $request, SalesReport $report): JsonResponse
    {
        return response()->json(['data' => $report->dashboard($request->user()->getKey())]);
    }
}
