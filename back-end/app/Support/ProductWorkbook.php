<?php

namespace App\Support;

use App\Services\OpeningStockImport;
use Generator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Exception as SpreadsheetException;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use ZipArchive;

final class ProductWorkbook
{
    public function rows(string $path): Generator
    {
        $this->checkArchive($path);

        $reader = (new Xlsx)->setReadDataOnly(true)->setReadEmptyCells(false);
        try {
            $sheet = $reader->listWorksheetInfo($path)[0] ?? null;
            if ($sheet === null || $sheet['totalRows'] === 0) {
                throw ValidationException::withMessages(['workbook' => 'The Excel workbook has no product rows.']);
            }

            if ($sheet['totalRows'] > 501) {
                throw ValidationException::withMessages(['workbook' => 'The first worksheet can contain up to 500 product rows.']);
            }

            $book = $reader->setLoadSheetsOnly($sheet['worksheetName'])->load($path);
        } catch (SpreadsheetException) {
            throw ValidationException::withMessages(['workbook' => 'The Excel workbook could not be read.']);
        }

        try {
            $worksheet = $book->getSheet(0);
            $header = $worksheet->rangeToArray(
                'A1:'.$sheet['lastColumnLetter'].'1',
                '',
                calculateFormulas: false,
                formatData: false,
                returnCellRef: true,
            )[1];
            $columns = $this->mapColumns($header);
            $empty = array_fill_keys(OpeningStockImport::COLUMNS, '');

            for ($line = 2; $line <= $sheet['totalRows']; $line++) {
                $values = $empty;
                foreach ($columns as $field => $letter) {
                    $cell = $worksheet->getCell($letter.$line);
                    if ($cell->getDataType() === DataType::TYPE_FORMULA) {
                        throw ValidationException::withMessages(['workbook' => "Excel row $line contains a formula. Paste its value instead."]);
                    }
                    $values[$field] = trim((string) $cell->getValue());
                }

                if ($values !== $empty) {
                    $values['opening_quantity'] = $values['opening_quantity'] === '' ? '0' : $values['opening_quantity'];
                    yield $line => array_values($values);
                }
            }
        } finally {
            $book->disconnectWorksheets();
        }
    }

    private function mapColumns(array $header): array
    {
        $columns = [];
        foreach ($header as $letter => $heading) {
            $name = Str::slug((string) $heading, '_');
            $field = match ($name) {
                'product_code', 'sku' => 'code',
                'product', 'product_name', 'english_name', 'name_english' => 'name',
                'khmer_name', 'name_khmer' => 'name_km',
                'quantity', 'qty', 'stock_quantity', 'opening_stock' => 'opening_quantity',
                'cost', 'purchase_cost', 'purchase_cost_usd' => 'unit_cost',
                'price', 'selling_price_usd' => 'selling_price',
                're_order_point' => 'reorder_point',
                default => $name,
            };

            if (! in_array($field, OpeningStockImport::COLUMNS, true)) {
                continue;
            }
            if (isset($columns[$field])) {
                throw ValidationException::withMessages(['workbook' => "The Excel workbook has more than one column for $field."]);
            }
            $columns[$field] = $letter;
        }

        if (! isset($columns['name'])) {
            throw ValidationException::withMessages(['workbook' => 'Add a Name or Product Name column to the first row of your Excel sheet.']);
        }

        return $columns;
    }

    private function checkArchive(string $path): void
    {
        $archive = new ZipArchive;
        if ($archive->open($path, ZipArchive::RDONLY) !== true) {
            throw ValidationException::withMessages(['workbook' => 'The Excel workbook could not be read.']);
        }

        try {
            $size = 0;
            for ($index = 0; $index < $archive->numFiles; $index++) {
                $size += $archive->statIndex($index)['size'];
                if ($size > 16 * 1024 * 1024) {
                    throw ValidationException::withMessages(['workbook' => 'The Excel workbook is too large. Copy the product rows into a fresh template.']);
                }
            }
        } finally {
            $archive->close();
        }
    }
}
