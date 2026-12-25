<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReportRangeRequest;
use App\Http\Requests\SalesPeriodRequest;
use App\Services\ReportWorkbook;
use App\Services\SalesReport;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class AdminReportController extends Controller
{
    public function show(SalesPeriodRequest $request, SalesReport $report): JsonResponse
    {
        return response()->json(['data' => $report->report(...$request->period())]);
    }

    public function period(ReportRangeRequest $request, SalesReport $report): JsonResponse
    {
        return response()->json(['data' => $report->range(...$request->range())]);
    }

    public function purchases(ReportRangeRequest $request, SalesReport $report): JsonResponse
    {
        $purchases = $report->purchaseRows(...$request->range())->paginate(12)
            ->through(function (object $row): object {
                $row->received_at = CarbonImmutable::parse($row->received_at, 'UTC')->toIso8601String();

                return $row;
            });

        return response()->json($purchases);
    }

    public function export(ReportRangeRequest $request, ReportWorkbook $workbook): BinaryFileResponse
    {
        [$start, $end] = $request->range();
        $path = tempnam(sys_get_temp_dir(), 'sell-room-report-');
        if ($path === false) {
            throw new RuntimeException('Could not create the report download.');
        }

        try {
            $workbook->write($path, $start, $end);
            clearstatcache(true, $path);
            $name = 'sales-report_'.$start->toDateString().'_to_'.$end->toDateString().'.xlsx';

            return response()->download($path, $name, [
                'Content-Type' => ReportWorkbook::CONTENT_TYPE,
                'Cache-Control' => 'private, no-store',
            ])->deleteFileAfterSend();
        } catch (Throwable $error) {
            unlink($path);

            throw $error;
        }
    }
}
