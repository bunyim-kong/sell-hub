<?php

namespace App\Services;

use App\Events\InventoryChanged;
use App\Events\SalesRecorded;
use App\Models\Activity;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class RecordSale
{
    public function __construct(private StockTransaction $transaction) {}

    public function __invoke(User $actor, array $input): Sale
    {
        $items = $this->combineItems($input['items']);
        $key = strtolower($input['request_key']);
        $note = $input['note'] ?? null;
        $invoice = $input['invoice_number'] ?? null;
        $payload = $invoice === null ? [$items, $note] : [$items, $note, $invoice];

        return $this->transaction->run(
            Sale::class, $actor, $key, $payload, array_keys($items),
            function (Collection $products, string $hash) use ($actor, $key, $note, $items, $invoice): Sale {
                $total = 0;
                $lines = [];

                foreach ($items as $id => $item) {
                    $product = $products->get($id);

                    if (! $product?->is_active || $product->stock_quantity < $item['quantity']) {
                        abort(409, 'One or more products are no longer available in the requested quantity.');
                    }

                    abort_if($product->selling_price === null, 409, 'Set a selling price before selling this product.');
                    $unitPrice = Money::cents($product->selling_price);

                    if ($unitPrice !== $item['price']) {
                        abort(409, 'A product price has changed. Review the cart before confirming.');
                    }

                    $lineTotal = Money::lineTotal($unitPrice, $item['quantity'], 'items');
                    $total += $lineTotal;

                    if ($total > Money::MAX_CENTS) {
                        throw ValidationException::withMessages(['items' => 'The sale total exceeds the supported amount.']);
                    }

                    $lines[] = [
                        'product_id' => $id,
                        'quantity' => $item['quantity'],
                        'unit_price' => Money::decimal($unitPrice),
                        'line_total' => Money::decimal($lineTotal),
                        'product_code_snapshot' => $product->code,
                        'product_name_snapshot' => $product->name,
                        'product_name_km_snapshot' => $product->name_km,
                    ];
                }

                $sale = Sale::create([
                    'reference' => 'S-'.Str::ulid(),
                    'request_key' => $key,
                    'request_hash' => $hash,
                    'user_id' => $actor->getKey(),
                    'total' => Money::decimal($total),
                    'sold_at' => now(),
                    'note' => $note,
                    'invoice_number' => $invoice,
                ]);

                foreach ($sale->items()->createMany($lines) as $line) {
                    $product = $products->get($line->product_id);
                    $product->stock_quantity -= $line->quantity;
                    $product->save();

                    $movement = StockMovement::create([
                        'product_id' => $product->getKey(),
                        'user_id' => $actor->getKey(),
                        'sale_item_id' => $line->getKey(),
                        'quantity_delta' => -$line->quantity,
                        'balance_after' => $product->stock_quantity,
                    ]);

                    event(new InventoryChanged($product->getKey(), $movement->getKey()));
                }

                Activity::record('sale.recorded', $sale, $actor, ['total' => $sale->total]);
                event(new SalesRecorded($sale->getKey()));

                return $sale;
            },
        );
    }

    private function combineItems(array $lines): array
    {
        $items = [];

        foreach ($lines as $line) {
            $id = (int) $line['product_id'];
            $price = Money::cents($line['expected_unit_price']);
            $previous = $items[$id] ?? ['price' => $price, 'quantity' => 0];
            $quantity = $previous['quantity'] + (int) $line['quantity'];

            if ($previous['price'] !== $price || $quantity > 2_147_483_647) {
                throw ValidationException::withMessages(['items' => 'The cart contains inconsistent prices or unsupported quantities.']);
            }

            $items[$id] = ['price' => $price, 'quantity' => $quantity];
        }

        ksort($items, SORT_NUMERIC);

        return $items;
    }
}
