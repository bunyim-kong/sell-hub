<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_view_active_inventory_without_purchase_costs(): void
    {
        foreach (['P001' => 0, 'P002' => 5, 'P003' => 6, 'P004' => 6] as $code => $quantity) {
            $product = Product::create([
                'code' => $code,
                'name' => $code,
                'unit_cost' => '0.25',
                'selling_price' => '0.50',
                'reorder_point' => 5,
            ]);

            $product->forceFill([
                'stock_quantity' => $quantity,
                'is_active' => $code !== 'P003',
            ])->save();
        }

        $this->actingAs(User::factory()->create())
            ->getJson('/api/inventory')
            ->assertOk()
            ->assertJsonPath('total', 3)
            ->assertJsonPath('data.0.stock_status', 'out_of_stock')
            ->assertJsonPath('data.1.stock_status', 'low_stock')
            ->assertJsonPath('data.2.stock_status', 'in_stock')
            ->assertJsonPath('data.2.code', 'P004')
            ->assertJsonMissingPath('data.0.unit_cost');
    }

    public function test_guest_staff_and_inactive_admin_access_is_restricted(): void
    {
        $this->get('/api/inventory')->assertUnauthorized();
        $this->getJson('/api/admin/products')->assertUnauthorized();

        $this->actingAs(User::factory()->create());
        $this->getJson('/api/admin/products')->assertForbidden();
        $this->postJson('/api/admin/products', [])->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin', 'is_active' => false]));
        $this->getJson('/api/inventory')->assertForbidden();
        $this->postJson('/api/admin/products', [])->assertUnauthorized();
    }

    public function test_checkout_availability_returns_only_requested_active_products_without_costs(): void
    {
        $available = Product::create([
            'code' => 'LIVE', 'name' => 'Available', 'unit_cost' => '0.25',
            'selling_price' => '0.50', 'reorder_point' => 0,
        ]);
        $archived = Product::create([
            'code' => 'ARCHIVED', 'name' => 'Archived', 'unit_cost' => '0.25',
            'selling_price' => '0.75', 'reorder_point' => 0,
        ]);
        $archived->forceFill(['is_active' => false])->save();

        $path = '/api/inventory/availability';
        $this->getJson($path)->assertUnauthorized();

        $this->actingAs(User::factory()->create());
        $this->getJson($path.'?ids=invalid')->assertUnprocessable()->assertJsonValidationErrors('ids');
        $this->getJson($path.'?'.http_build_query(['ids' => [$available->id, $archived->id]]))
            ->assertOk()
            ->assertExactJson(['data' => [['id' => $available->id, 'stock_quantity' => 0, 'selling_price' => '0.50']]]);
    }

    public function test_admin_can_create_a_product_and_its_stock_starts_at_zero(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));

        $payload = [
            'code' => ' water-01 ',
            'name' => 'Water',
            'unit_cost' => '0.25',
            'selling_price' => '0.50',
            'reorder_point' => 5,
        ];

        $this->postJson('/api/admin/products', $payload)
            ->assertCreated()
            ->assertJsonPath('data.code', 'WATER-01')
            ->assertJsonPath('data.unit_cost', '0.25')
            ->assertJsonPath('data.selling_price', '0.50')
            ->assertJsonPath('data.stock_quantity', 0)
            ->assertJsonPath('data.stock_status', 'out_of_stock');

        $this->getJson('/api/admin/products')
            ->assertOk()
            ->assertJsonPath('data.0.unit_cost', '0.25');

        $this->postJson('/api/admin/products', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('code');

        $this->postJson('/api/admin/products', [
            ...$payload,
            'code' => 'WATER-02',
            'stock_quantity' => 10,
            'unit_cost' => '0.001',
            'selling_price' => -1,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['stock_quantity', 'unit_cost', 'selling_price']);

        $this->assertDatabaseCount('products', 1);
    }

    public function test_archiving_moves_a_product_from_the_active_to_the_archived_catalog(): void
    {
        $this->actingAsAdmin(User::factory()->create(['role' => 'admin']));
        $product = Product::create([
            'code' => 'ARCHIVE-ME',
            'name' => 'Product to archive',
            'unit_cost' => '0.25',
            'selling_price' => '0.50',
            'reorder_point' => 5,
        ]);

        $this->getJson('/api/admin/products?catalog=active')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/admin/products?catalog=archived')->assertOk()->assertJsonPath('total', 0);
        $this->deleteJson('/api/admin/products/'.$product->id)->assertNoContent();
        $this->getJson('/api/admin/products?catalog=active')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/api/admin/products?catalog=archived&q=ARCHIVE-ME')->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $product->id)
            ->assertJsonPath('data.0.is_active', false);
        $this->getJson('/api/admin/inventory')->assertOk()->assertJsonPath('total', 0);
    }
}
