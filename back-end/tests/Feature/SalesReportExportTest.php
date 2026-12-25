<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use SimpleXMLElement;
use Tests\TestCase;
use ZipArchive;

class SalesReportExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_period_and_workbook_include_the_same_local_day_totals_and_item_details(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $product = Product::create([
            'code' => '0005', 'name' => '=Text & Cloth', 'unit_cost' => '0.10',
            'selling_price' => '0.29', 'reorder_point' => 0,
        ]);
        $this->travelTo(now()->setDate(2026, 12, 31)->setTime(16, 59, 59));
        $this->actingAsAdmin($admin)->postJson('/api/admin/stock-in', [
            'request_key' => Str::uuid()->toString(), 'product_id' => $product->id,
            'quantity' => 5, 'unit_cost' => '0.10',
        ])->assertCreated();
        $items = [['product_id' => $product->id, 'quantity' => 1, 'expected_unit_price' => '0.29']];
        $this->postJson('/api/sales', ['items' => $items, 'request_key' => Str::uuid()->toString()])->assertCreated();
        $this->travel(1)->second();
        $this->postJson('/api/sales', ['items' => $items, 'request_key' => Str::uuid()->toString()])->assertCreated();

        $query = '?start=2026-12-30&end=2026-12-31';
        $this->getJson('/api/admin/reports/period'.$query)->assertOk()
            ->assertJsonPath('data.sales', ['total' => '0.29', 'count' => 1, 'units' => 1])
            ->assertJsonPath('data.purchases.total', '0.50')
            ->assertJsonPath('data.daily_sales.0.count', 0)
            ->assertJsonPath('data.daily_sales.1.units', 1)
            ->assertJsonPath('data.products.0.code', '0005');
        $this->getJson('/api/admin/reports/purchases'.$query)->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.code', '0005');

        $response = $this->get('/api/admin/reports/export'.$query)->assertOk()
            ->assertDownload('sales-report_2026-12-30_to_2026-12-31.xlsx');
        $file = $response->baseResponse->getFile()->getPathname();
        $zip = new ZipArchive;

        try {
            $this->assertTrue($zip->open($file));
            $book = $this->xml($zip, 'xl/workbook.xml');
            $this->assertSame(['Summary', 'Daily Sales', 'Sales Detail', 'Product Performance', 'Purchases'],
                array_map(fn (SimpleXMLElement $sheet): string => (string) $sheet['name'], iterator_to_array($book->sheets->sheet, false)));

            $summary = $this->xml($zip, 'xl/worksheets/sheet1.xml');
            $this->assertSame('0.29', (string) $summary->sheetData->row[5]->c[1]->v);
            $this->assertEqualsWithDelta(0.50, (float) $summary->sheetData->row[8]->c[1]->v, 0.00001);

            $daily = $this->xml($zip, 'xl/worksheets/sheet2.xml');
            $this->assertCount(3, $daily->sheetData->row);
            $this->assertSame('0.29', (string) $daily->sheetData->row[2]->c[3]->v);

            $sales = $this->xml($zip, 'xl/worksheets/sheet3.xml');
            $this->assertCount(2, $sales->sheetData->row);
            $this->assertSame('1', (string) $sales->sheetViews->sheetView->pane['ySplit']);
            $this->assertSame('A1:H2', (string) $sales->autoFilter['ref']);
            $line = $sales->sheetData->row[1];
            $this->assertSame('4', (string) $line->c[1]['s']);
            $this->assertSame('0005', (string) $line->c[2]->is->t);
            $this->assertSame('inlineStr', (string) $line->c[3]['t']);
            $this->assertSame('=Text & Cloth', (string) $line->c[3]->is->t);
            $this->assertSame('0.29', (string) $line->c[7]->v);

            $purchases = $this->xml($zip, 'xl/worksheets/sheet5.xml');
            $this->assertCount(2, $purchases->sheetData->row);
            $this->assertEqualsWithDelta(0.50, (float) $purchases->sheetData->row[1]->c[7]->v, 0.00001);
        } finally {
            $zip->close();
            unlink($file);
        }
    }

    public function test_report_presets_validation_and_access(): void
    {
        $this->travelTo(now()->setDate(2027, 1, 1));
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));
        $this->getJson('/api/admin/reports/period?preset=last-month')->assertOk()
            ->assertJsonPath('data.start', '2026-12-01')
            ->assertJsonPath('data.end', '2026-12-31')
            ->assertJsonPath('data.sales.total', '0.00');
        $this->getJson('/api/admin/reports/period?start=2026-12-30')->assertUnprocessable()
            ->assertJsonValidationErrors('end');
        $this->getJson('/api/admin/reports/export?start=2025-01-01&end=2026-01-02')->assertUnprocessable()
            ->assertJsonValidationErrors('end');
        $this->getJson('/api/admin/reports/export?start=2026-12-31&end=2026-12-30')->assertUnprocessable()
            ->assertJsonValidationErrors('end');

        $this->actingAs(User::factory()->create());
        $this->getJson('/api/admin/reports/period')->assertForbidden();
        $this->getJson('/api/admin/reports/purchases')->assertForbidden();
        $this->getJson('/api/admin/reports/export')->assertForbidden();
    }

    private function xml(ZipArchive $zip, string $name): SimpleXMLElement
    {
        $contents = $zip->getFromName($name);
        $this->assertIsString($contents);

        return new SimpleXMLElement($contents);
    }
}
