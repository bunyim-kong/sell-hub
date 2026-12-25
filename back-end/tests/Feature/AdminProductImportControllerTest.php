<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx as XlsxReader;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class AdminProductImportControllerTest extends TestCase
{
    use RefreshDatabase;

    private const HEADERS = ['code', 'name', 'name_km', 'opening_quantity', 'unit_cost', 'selling_price', 'reorder_point'];

    public function test_admin_can_import_thirty_products_with_opening_stock_into_inventory(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));
        $rows = [];
        for ($i = 1; $i <= 30; $i++) {
            $rows[] = ["sku-$i", "Product $i", $i === 1 ? 'អង្ករ' : '', $i === 1 ? 12 : null, 2.5, 3.75, 5];
        }

        $this->upload($rows)->assertCreated()->assertJsonPath('data.count', 30);

        $this->getJson('/api/admin/inventory?q=SKU-1&status=in_stock')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.stock_quantity', 12)
            ->assertJsonPath('data.0.name_km', 'អង្ករ');
        $this->assertDatabaseCount('products', 30);
        $this->assertDatabaseHas('products', ['code' => 'SKU-30', 'stock_quantity' => 0]);
        $this->assertDatabaseCount('stock_receipts', 1);
        $this->assertDatabaseHas('stock_receipts', ['kind' => 'opening', 'quantity' => 12]);
        $this->assertDatabaseHas('stock_movements', ['quantity_delta' => 12, 'balance_after' => 12]);
    }

    public function test_a_duplicate_workbook_code_returns_422_without_writing_any_rows(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));

        $this->upload([
            ['SAME', 'First product', '', 10, 2.5, 3.75, 5],
            ['same', 'Second product', '', 0, 2.5, 3.75, 5],
        ])->assertUnprocessable()->assertJsonPath('errors.workbook.0', 'Excel row 3 repeats a product code.');

        $this->assertDatabaseCount('products', 0);
        $this->assertDatabaseCount('stock_receipts', 0);
    }

    public function test_a_name_and_quantity_sheet_imports_with_blank_prices_and_an_editable_product_code(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));

        $this->upload([[12, 'Jasmine rice'], [null, 'Rice noodles']], ['Quantity', 'Product Name'])
            ->assertCreated()->assertJsonPath('data.count', 2);

        $product = Product::query()->where('name', 'Jasmine rice')->firstOrFail();
        $this->assertStringStartsWith('IMP-', $product->code);
        $this->assertDatabaseHas('products', [
            'id' => $product->id, 'stock_quantity' => 12,
            'unit_cost' => null, 'selling_price' => null, 'reorder_point' => null,
        ]);
        $this->assertDatabaseHas('products', ['name' => 'Rice noodles', 'stock_quantity' => 0]);
        $this->assertDatabaseHas('stock_receipts', [
            'product_id' => $product->id, 'kind' => 'opening', 'quantity' => 12,
            'unit_cost' => null, 'total' => null,
        ]);
        $this->getJson('/api/admin/inventory?status=in_stock')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.average_unit_cost', null)
            ->assertJsonPath('data.0.stock_value', null);
        $this->getJson('/api/admin/transactions?type=stock_in')->assertOk()->assertJsonPath('data.0.total', null);
        $this->getJson('/api/reorder')->assertOk()->assertJsonPath('total', 0);

        $this->patchJson('/api/admin/products/'.$product->id, [
            'name' => 'Jasmine rice 1 kg', 'unit_cost' => null,
            'selling_price' => '3.50', 'reorder_point' => 12,
        ])->assertOk()
            ->assertJsonPath('data.unit_cost', null)
            ->assertJsonPath('data.selling_price', '3.50')
            ->assertJsonPath('data.reorder_point', 12);
        $this->getJson('/api/reorder')->assertOk()->assertJsonPath('total', 1);
    }

    public function test_an_imported_product_requires_a_selling_price_before_checkout(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));
        $this->upload([['Jasmine rice', 12]], ['Name', 'Qty'])->assertCreated();
        $product = Product::query()->firstOrFail();
        $sale = [
            'request_key' => (string) Str::uuid(),
            'items' => [['product_id' => $product->id, 'quantity' => 1, 'expected_unit_price' => '0.00']],
        ];

        $this->postJson('/api/sales', $sale)->assertConflict()
            ->assertJsonPath('message', 'Set a selling price before selling this product.');
        $this->assertDatabaseCount('sales', 0);

        $this->patchJson('/api/admin/products/'.$product->id, ['selling_price' => '0.00'])->assertOk();
        $this->postJson('/api/sales', $sale)->assertCreated();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock_quantity' => 11]);
    }

    public function test_uploading_a_saved_catalog_again_returns_422_without_duplicating_stock(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));
        $rows = [['ALREADY-IMPORTED', 'First product', '', 10, 2.5, 3.75, 5]];
        $this->upload($rows)->assertCreated();

        $this->upload($rows)->assertUnprocessable()
            ->assertJsonPath('errors.workbook.0', 'Product code ALREADY-IMPORTED already exists. No products were imported.');

        $this->assertDatabaseCount('products', 1);
        $this->assertDatabaseCount('stock_receipts', 1);
    }

    public function test_admin_can_download_the_excel_template_with_the_import_headers(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));

        $response = $this->get('/api/admin/products/import-template')
            ->assertOk()
            ->assertDownload('product-import-template.xlsx');

        $path = $response->baseResponse->getFile()->getPathname();
        try {
            $workbook = (new XlsxReader)->load($path);
            $this->assertSame(self::HEADERS, $workbook->getSheet(0)->rangeToArray('A1:G1')[0]);
        } finally {
            unlink($path);
        }
    }

    public function test_guests_and_staff_cannot_import_products(): void
    {
        $this->postJson('/api/admin/products/import')->assertUnauthorized();

        $this->actingAs(User::factory()->create());
        $this->postJson('/api/admin/products/import')->assertForbidden();
        $this->get('/api/admin/products/import-template')->assertForbidden();
    }

    private function upload(array $rows, array $headers = self::HEADERS): TestResponse
    {
        $temp = tmpfile();

        try {
            $path = stream_get_meta_data($temp)['uri'];
            $workbook = new Spreadsheet;
            $workbook->getActiveSheet()->fromArray([$headers, ...$rows]);
            (new Xlsx($workbook))->save($path);

            return $this->post('/api/admin/products/import', [
                'workbook' => new UploadedFile($path, 'products.xlsx', test: true),
            ], ['Accept' => 'application/json']);
        } finally {
            fclose($temp);
        }
    }
}
