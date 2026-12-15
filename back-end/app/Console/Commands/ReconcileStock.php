<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ReconcileStock extends Command
{
    protected $signature = 'sell-room:reconcile-stock';

    protected $description = 'Check product balances against the stock movement ledger';

    public function handle(): int
    {
        $balances = DB::table('stock_movements')->select('product_id')
            ->selectRaw('SUM(quantity_delta) AS quantity')->groupBy('product_id');
        $differences = DB::table('products')->leftJoinSub($balances, 'ledger', 'products.id', '=', 'ledger.product_id')
            ->whereRaw('products.stock_quantity <> COALESCE(ledger.quantity, 0)')
            ->select('products.id', 'products.stock_quantity')
            ->selectRaw('COALESCE(ledger.quantity, 0) AS ledger_quantity')
            ->orderBy('products.id');

        $mismatches = 0;

        foreach ($differences->cursor() as $row) {
            $mismatches++;
            Log::error('Product stock balance differs from the ledger.', (array) $row);
        }

        if ($mismatches > 0) {
            $this->error("$mismatches product balances differ from the ledger.");

            return self::FAILURE;
        }

        $this->info('Product stock balances match the ledger.');

        return self::SUCCESS;
    }
}
