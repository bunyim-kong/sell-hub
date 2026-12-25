<?php

namespace App\Http\Controllers\admin;

use App\Http\Controllers\Controller;
use App\Services\OpeningStockImport;
use App\Support\ExcelWorkbook;
use App\Support\ProductWorkbook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class AdminProductImportController extends Controller
{
    public function store(Request $request, ProductWorkbook $workbook, OpeningStockImport $importer): JsonResponse
    {
        $validated = $request->validate([
            'workbook' => ['required', 'file', 'extensions:xlsx', 'mimes:xlsx', 'max:2048'],
        ]);

        $rows = $importer->validateRows(
            $workbook->rows($validated['workbook']->getPathname()),
            'workbook',
            'Excel',
            allowMissingDetails: true,
        );
        $importer->import($rows, $request->user(), 'workbook');

        return response()->json(['data' => ['count' => count($rows)]], 201);
    }

    public function template(ExcelWorkbook $workbook): BinaryFileResponse
    {
        $path = tempnam(sys_get_temp_dir(), 'sell-room-products-');
        if ($path === false) {
            throw new RuntimeException('Could not create the product template.');
        }

        try {
            $workbook->write($path, [
                'Products' => [
                    'headers' => OpeningStockImport::COLUMNS,
                    'widths' => [18, 32, 32, 22, 14, 16, 18],
                    'rows' => [],
                ],
            ]);
            clearstatcache(true, $path);

            return response()->download($path, 'product-import-template.xlsx', [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Cache-Control' => 'private, no-store',
            ])->deleteFileAfterSend();
        } catch (Throwable $error) {
            unlink($path);

            throw $error;
        }
    }
}
