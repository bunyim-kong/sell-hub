<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class StockWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_receipts_and_sales_save_once_with_exact_totals_and_historical_prices(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create();
        $product = $this->product('P001');
        $receipt = [
            'request_key' => Str::uuid()->toString(), 'product_id' => $product->id,
            'quantity' => 5, 'unit_cost' => '0.10',
        ];

        $this->actingAs($staff)->postJson('/api/admin/stock-in', $receipt)->assertForbidden();
        $this->actingAsAdmin($admin)->postJson('/api/admin/stock-in', $receipt)
            ->assertCreated()->assertJsonPath('data.total', '0.50');
        $this->postJson('/api/admin/stock-in', $receipt)->assertOk();
        $this->postJson('/api/admin/stock-in', [...$receipt, 'quantity' => 6])->assertConflict();

        $item = ['product_id' => $product->id, 'quantity' => 1, 'expected_unit_price' => '0.29'];
        $cart = ['request_key' => Str::uuid()->toString(), 'items' => [$item, $item]];
        $sale = $this->actingAs($staff)->postJson('/api/sales', $cart)->assertCreated()
            ->assertJsonPath('data.total', '0.58')->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.quantity', 2)->json('data');

        $this->getJson('/api/sales/'.$sale['reference'])->assertOk();
        $this->postJson('/api/sales', [...$cart, 'items' => [[...$item, 'quantity' => 2]]])->assertOk();

        $this->actingAs(User::factory()->create())->getJson('/api/sales/'.$sale['reference'])->assertNotFound();
        $this->postJson('/api/sales', $cart)->assertConflict();

        $this->actingAsAdmin($admin)->patchJson('/api/admin/products/'.$product->id, ['name' => 'Renamed', 'selling_price' => '0.45'])
            ->assertOk()->assertJsonPath('data.unit_cost', '0.10');
        $this->deleteJson('/api/admin/products/'.$product->id)->assertNoContent();
        $this->deleteJson('/api/admin/products/'.$product->id)->assertNoContent();
        $this->getJson('/api/inventory')->assertJsonPath('total', 0);

        $this->actingAs($staff)->postJson('/api/sales', $cart)->assertOk()->assertJsonPath('data.total', '0.58');
        $this->getJson('/api/sales/'.$sale['reference'])->assertJsonPath('data.items.0.product_name_snapshot', 'Product P001');

        $this->assertDatabaseCount('sales', 1);
        $this->assertDatabaseCount('stock_receipts', 1);
        $this->assertDatabaseCount('stock_movements', 2);
        $this->assertDatabaseCount('activity_log', 4);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock_quantity' => 3, 'is_active' => false]);
        $this->artisan('sell-room:reconcile-stock')->assertSuccessful();
    }

    public function test_failed_sales_leave_stock_and_transaction_records_intact(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $first = $this->product('P001');
        $second = $this->product('P002');

        $this->actingAsAdmin($admin)->postJson('/api/admin/stock-in', [
            'request_key' => Str::uuid()->toString(), 'product_id' => $first->id,
            'quantity' => 2, 'unit_cost' => '0.10',
        ])->assertCreated();

        $cart = ['request_key' => Str::uuid()->toString(), 'items' => [
            ['product_id' => $first->id, 'quantity' => 1, 'expected_unit_price' => '0.29'],
            ['product_id' => $second->id, 'quantity' => 1, 'expected_unit_price' => '0.29'],
        ]];

        $this->actingAs(User::factory()->create())->postJson('/api/sales', $cart)->assertConflict();
        $this->postJson('/api/sales', [...$cart, 'items' => [
            ['product_id' => $first->id, 'quantity' => 1, 'expected_unit_price' => '0.01'],
        ]])->assertConflict();
        $this->postJson('/api/sales', [...$cart, 'total' => '0.01'])->assertUnprocessable();

        $this->assertDatabaseHas('products', ['id' => $first->id, 'stock_quantity' => 2]);
        $this->assertDatabaseCount('sales', 0);
        $this->assertDatabaseCount('sale_items', 0);
        $this->assertDatabaseCount('stock_movements', 1);
        $this->assertDatabaseCount('activity_log', 1);
    }

    public function test_reports_and_transaction_filters_use_local_date_boundaries_and_role_visibility(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create();
        $product = $this->product('P001');
        $this->travelTo(now()->setDate(2026, 12, 31)->setTime(16, 59, 59));

        $this->actingAsAdmin($admin)->postJson('/api/admin/stock-in', [
            'request_key' => Str::uuid()->toString(), 'product_id' => $product->id,
            'quantity' => 5, 'unit_cost' => '0.10',
        ])->assertCreated();
        $cart = ['items' => [['product_id' => $product->id, 'quantity' => 1, 'expected_unit_price' => '0.29']]];
        $this->actingAs($staff)->postJson('/api/sales', $cart + ['request_key' => Str::uuid()->toString()])->assertCreated();

        $this->travel(1)->second();
        $this->actingAsAdmin($admin)->postJson('/api/sales', $cart + ['request_key' => Str::uuid()->toString()])->assertCreated();

        $this->getJson('/api/admin/transactions')->assertOk()->assertJsonPath('total', 3);
        $this->getJson('/api/admin/transactions?type=stock_in&to=2026-12-31&q=p001')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.total', '0.50');
        $this->getJson('/api/admin/reports?date=2027-01-01&month=2026-12')
            ->assertOk()
            ->assertJsonPath('data.day_sales.total', '0.29')
            ->assertJsonPath('data.month_sales.total', '0.29')
            ->assertJsonPath('data.month_sales.count', 1)
            ->assertJsonPath('data.month_sales.units', 1)
            ->assertJsonPath('data.month_purchases.total', '0.50')
            ->assertJsonPath('data.daily_sales.30.total', '0.29')
            ->assertJsonPath('data.best_sellers.0.units', 1);
        $this->getJson('/api/admin/dashboard')->assertOk()->assertJsonPath('data.sales_today.count', 1);
        $this->getJson('/api/admin/dashboard?date=2027-01-01&month=2026-12')
            ->assertOk()
            ->assertJsonPath('data.sales.date', '2027-01-01')
            ->assertJsonPath('data.sales.month', '2026-12')
            ->assertJsonPath('data.sales.day_sales.total', '0.29')
            ->assertJsonPath('data.sales.month_sales.total', '0.29')
            ->assertJsonPath('data.sales.all_time_sales.total', '0.58')
            ->assertJsonPath('data.sales.daily_sales.30.total', '0.29');

        $this->actingAs($staff)->getJson('/api/transactions?from=2027-01-01')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/api/transactions')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/transactions?type=stock_in')->assertForbidden();
        $this->getJson('/api/admin/reports')->assertForbidden();
        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.sales_today.total', '0.00')
            ->assertJsonPath('data.sales.month_sales.total', '0.00')
            ->assertJsonPath('data.sales.daily_sales.0.total', '0.00');
        $this->getJson('/api/dashboard?date=2027-01-01&month=2026-12')
            ->assertOk()
            ->assertJsonPath('data.sales.day_sales.total', '0.00')
            ->assertJsonPath('data.sales.month_sales.total', '0.29')
            ->assertJsonPath('data.sales.all_time_sales.total', '0.29')
            ->assertJsonPath('data.sales.daily_sales.30.total', '0.29');
        $this->getJson('/api/dashboard?date=2026-02-30&month=2026-13')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date', 'month']);
    }

    private function product(string $code): Product
    {
        return Product::create([
            'code' => $code, 'name' => "Product $code", 'unit_cost' => '0.12',
            'selling_price' => '0.29', 'reorder_point' => 3,
        ]);
    }
}
