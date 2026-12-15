<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class WorkbookCompatibilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_opening_stock_is_validated_in_preview_and_excluded_from_purchase_totals(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $file = tempnam(sys_get_temp_dir(), 'sell-room-opening-');

        try {
            $header = "code,name,name_km,opening_quantity,unit_cost,selling_price,reorder_point\n";
            $rows = "TEST-01,Notebook,សៀវភៅ,2,0.10,0.45,1\n";
            file_put_contents($file, $header.$rows."TEST-02,Pen,,4,,0.50,2\n");

            $this->artisan('sell-room:import-opening-stock', ['csv' => $file, 'admin' => $admin->email, '--apply' => true])
                ->assertFailed();
            $this->assertDatabaseEmpty('products');

            file_put_contents($file, $header.$rows);
            $this->artisan('sell-room:import-opening-stock', ['csv' => $file, 'admin' => $admin->email])->assertSuccessful();
            $this->assertDatabaseEmpty('products');

            $arguments = ['csv' => $file, 'admin' => $admin->email, '--apply' => true];
            $this->artisan('sell-room:import-opening-stock', $arguments)->assertSuccessful();
            $this->artisan('sell-room:import-opening-stock', $arguments)->assertFailed();
        } finally {
            unlink($file);
        }

        $product = Product::where('code', 'TEST-01')->firstOrFail();
        $this->assertDatabaseHas('stock_receipts', ['product_id' => $product->id, 'kind' => 'opening', 'quantity' => 2]);
        $this->assertDatabaseCount('stock_movements', 1);
        $this->actingAsAdmin($admin)->getJson('/api/admin/reports')->assertOk()
            ->assertJsonPath('data.month_purchases.total', '0.00');
        $this->getJson('/api/admin/transactions')->assertJsonPath('data.0.receipt_kind', 'opening');

        $this->postJson('/api/admin/stock-in', [
            'request_key' => Str::uuid()->toString(), 'product_id' => $product->id, 'quantity' => 1, 'unit_cost' => '0.60',
        ])->assertCreated();

        $sale = [
            'request_key' => Str::uuid()->toString(),
            'items' => [['product_id' => $product->id, 'quantity' => 1, 'expected_unit_price' => '0.45']],
            'invoice_number' => 'PAPER-101',
        ];
        $this->postJson('/api/sales', $sale)->assertCreated()
            ->assertJsonPath('data.invoice_number', 'PAPER-101')
            ->assertJsonPath('data.items.0.product_name_km_snapshot', 'សៀវភៅ');
        $this->postJson('/api/sales', [...$sale, 'invoice_number' => 'PAPER-102'])->assertConflict();

        $this->getJson('/api/admin/inventory')->assertOk()
            ->assertJsonPath('data.0.unit_cost', '0.60')
            ->assertJsonPath('data.0.average_unit_cost', '0.2667')
            ->assertJsonPath('data.0.stock_value', '0.53');
        $this->getJson('/api/admin/transactions?q=PAPER-101')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.invoice_number', 'PAPER-101');
        $this->getJson('/api/admin/reports')->assertJsonPath('data.month_purchases.total', '0.60');

        $staff = User::factory()->create();
        $this->actingAs($staff)->getJson('/api/inventory?'.http_build_query(['q' => 'សៀវភៅ']))
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.name_km', 'សៀវភៅ')
            ->assertJsonMissingPath('data.0.average_unit_cost');
        $this->getJson('/api/admin/inventory')->assertForbidden();
        $this->artisan('sell-room:reconcile-stock')->assertSuccessful();
    }
}
