<?php

namespace App\Services;

use App\Events\InventoryChanged;
use App\Models\Activity;
use App\Models\StockMovement;
use App\Models\StockReceipt;
use App\Models\User;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class ReceiveStock
{
    public function __construct(private StockTransaction $transaction) {}

    public function __invoke(User $actor, array $input, bool $opening = false): StockReceipt
    {
        $id = (int) $input['product_id'];
        $quantity = (int) $input['quantity'];
        $cost = $opening && $input['unit_cost'] === null ? null : Money::cents($input['unit_cost']);
        $note = $input['note'] ?? null;
        $key = strtolower($input['request_key']);
        $payload = $opening ? [$id, $quantity, $cost, $note, 'opening'] : [$id, $quantity, $cost, $note];

        return $this->transaction->run(
            StockReceipt::class, $actor, $key, $payload, [$id],
            function (Collection $products, string $hash) use ($actor, $key, $id, $quantity, $cost, $note, $opening): StockReceipt {
                $product = $products->get($id);

                if (! $product?->is_active) {
                    abort(409, 'This product is no longer available to receive stock.');
                }

                abort_if(
                    $opening && StockMovement::query()->where('product_id', $id)->exists(),
                    409,
                    'Opening stock can only be recorded before other stock movements.',
                );

                $balance = $product->stock_quantity + $quantity;

                if ($balance > 4_294_967_295) {
                    throw ValidationException::withMessages(['quantity' => 'The resulting stock exceeds the supported quantity.']);
                }

                $receipt = StockReceipt::create([
                    'reference' => 'P-'.Str::ulid(),
                    'request_key' => $key,
                    'request_hash' => $hash,
                    'product_id' => $id,
                    'user_id' => $actor->getKey(),
                    'quantity' => $quantity,
                    'unit_cost' => $cost === null ? null : Money::decimal($cost),
                    'total' => $cost === null ? null : Money::decimal(Money::lineTotal($cost, $quantity, 'quantity')),
                    'product_code_snapshot' => $product->code,
                    'product_name_snapshot' => $product->name,
                    'product_name_km_snapshot' => $product->name_km,
                    'kind' => $opening ? 'opening' : 'purchase',
                    'received_at' => now(),
                    'note' => $note,
                ]);

                $product->stock_quantity = $balance;
                $product->unit_cost = $receipt->unit_cost;
                $product->save();

                $movement = StockMovement::create([
                    'product_id' => $id,
                    'user_id' => $actor->getKey(),
                    'stock_receipt_id' => $receipt->getKey(),
                    'quantity_delta' => $quantity,
                    'balance_after' => $balance,
                ]);

                Activity::record($opening ? 'stock.opening_recorded' : 'stock.received', $receipt, $actor, [
                    'quantity' => $quantity, 'total' => $receipt->total,
                ]);
                event(new InventoryChanged($id, $movement->getKey()));

                return $receipt;
            },
        );
    }
}
