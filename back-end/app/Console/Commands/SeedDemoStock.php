<?php

namespace App\Console\Commands;

use App\Models\Product;
use App\Models\User;
use App\Services\ReceiveStock;
use Illuminate\Console\Command;
use Ramsey\Uuid\Uuid;

class SeedDemoStock extends Command
{
    protected $signature = 'sell-room:seed-demo {admin : Email of an active local admin}';

    protected $description = 'Create the fictional proposal products and their opening receipts on a local database';

    public function handle(ReceiveStock $receive): int
    {
        if (! app()->environment('local', 'testing')) {
            $this->error('Demo stock is available only in local and testing environments.');

            return self::FAILURE;
        }

        $admin = User::query()->where('email', strtolower($this->argument('admin')))
            ->where('role', 'admin')->where('is_active', true)->first();

        if (! $admin) {
            $this->error('An active local admin is required.');

            return self::FAILURE;
        }

        $fixtures = [
            ['P001', 'Water', '0.25', '0.50', 12],
            ['P002', 'Orange juice', '0.60', '1.00', 4],
            ['P003', 'Cookies', '0.35', '0.75', 0],
        ];

        foreach ($fixtures as [$code, $name, $cost, $price, $quantity]) {
            $product = Product::firstOrCreate(['code' => $code], [
                'name' => $name, 'unit_cost' => $cost, 'selling_price' => $price, 'reorder_point' => 5,
            ]);

            if ($quantity > 0) {
                $receive($admin, [
                    'request_key' => Uuid::uuid5(Uuid::NAMESPACE_URL, 'sell-room/demo-stock/'.$code)->toString(),
                    'product_id' => $product->getKey(),
                    'quantity' => $quantity,
                    'unit_cost' => $cost,
                    'note' => 'Opening demo stock',
                ]);
            }
        }

        $this->info('Demo stock is ready.');

        return self::SUCCESS;
    }
}
