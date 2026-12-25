<?php

namespace App\Services;

use App\Support\BusinessDate;
use App\Support\ExcelWorkbook;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

final class ReportWorkbook
{
    public const CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    public function __construct(
        private SalesReport $reports,
        private ExcelWorkbook $workbook,
    ) {}

    public function write(string $path, CarbonImmutable $start, CarbonImmutable $end): void
    {
        DB::transaction(function () use ($path, $start, $end): void {
            $report = $this->reports->range($start, $end);

            $this->workbook->write($path, [
                'Summary' => [
                    'headers' => ['Sales report', 'Value'],
                    'widths' => [27, 25],
                    'rows' => [
                        ['Start date', $start],
                        ['End date (inclusive)', $end],
                        ['Time zone', BusinessDate::ZONE],
                        ['Currency', 'USD'],
                        ['Sales revenue', (float) $report['sales']['total']],
                        ['Transactions', $report['sales']['count']],
                        ['Units sold', $report['sales']['units']],
                        ['Purchase spending', (float) $report['purchases']['total']],
                        ['Purchase receipts', $report['purchases']['count']],
                        ['Units purchased', $report['purchases']['units']],
                    ],
                ],
                'Daily Sales' => [
                    'headers' => ['Date', 'Transactions', 'Units sold', 'Sales revenue (USD)'],
                    'widths' => [16, 18, 15, 25],
                    'rows' => array_map(fn (array $day) => [
                        BusinessDate::day($day['date']), $day['count'], $day['units'], (float) $day['total'],
                    ], $report['daily_sales']),
                ],
                'Sales Detail' => [
                    'headers' => ['Sale reference', 'Sold at', 'Product code', 'Product', 'Product (Khmer)', 'Quantity', 'Unit price (USD)', 'Line total (USD)'],
                    'widths' => [29, 24, 19, 34, 34, 14, 21, 22],
                    'timestamps' => [1],
                    'rows' => $this->reports->saleRows($start, $end)->lazy()->map(fn (object $row) => [
                        $row->reference, $this->localTimestamp($row->sold_at), $row->code, $row->name, $row->name_km,
                        (int) $row->quantity, (float) $row->unit_price, (float) $row->line_total,
                    ]),
                ],
                'Product Performance' => [
                    'headers' => ['Product code', 'Product', 'Product (Khmer)', 'Units sold', 'Sales revenue (USD)'],
                    'widths' => [19, 34, 34, 15, 25],
                    'rows' => $report['products']->map(fn (array $row) => [
                        $row['code'], $row['name'], $row['name_km'], $row['units'], (float) $row['total'],
                    ]),
                ],
                'Purchases' => [
                    'headers' => ['Receipt reference', 'Received at', 'Product code', 'Product', 'Product (Khmer)', 'Quantity', 'Unit cost (USD)', 'Total cost (USD)'],
                    'widths' => [29, 24, 19, 34, 34, 14, 21, 22],
                    'timestamps' => [1],
                    'rows' => $this->reports->purchaseRows($start, $end)->lazy()->map(fn (object $row) => [
                        $row->reference, $this->localTimestamp($row->received_at), $row->code, $row->name, $row->name_km,
                        (int) $row->quantity, (float) $row->unit_cost, (float) $row->total,
                    ]),
                ],
            ]);
        });
    }

    private function localTimestamp(string $value): CarbonImmutable
    {
        return CarbonImmutable::parse($value, 'UTC')->setTimezone(BusinessDate::ZONE);
    }
}
