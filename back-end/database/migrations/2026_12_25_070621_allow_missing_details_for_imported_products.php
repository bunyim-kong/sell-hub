<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->decimal('unit_cost', 12, 2)->nullable()->change();
            $table->decimal('selling_price', 12, 2)->nullable()->change();
            $table->unsignedInteger('reorder_point')->default(0)->nullable()->change();
        });

        Schema::table('stock_receipts', function (Blueprint $table) {
            $table->decimal('unit_cost', 12, 2)->nullable()->change();
            $table->decimal('total', 12, 2)->nullable()->change();
        });
    }

    public function down(): void
    {
        $incompleteProducts = DB::table('products')
            ->whereNull('unit_cost')->orWhereNull('selling_price')->orWhereNull('reorder_point')->exists();
        $unpricedReceipts = DB::table('stock_receipts')->whereNull('unit_cost')->orWhereNull('total')->exists();

        if ($incompleteProducts || $unpricedReceipts) {
            throw new RuntimeException('The previous schema requires a price and cost for all imported stock.');
        }

        Schema::table('stock_receipts', function (Blueprint $table) {
            $table->decimal('unit_cost', 12, 2)->change();
            $table->decimal('total', 12, 2)->change();
        });

        Schema::table('products', function (Blueprint $table) {
            $table->decimal('unit_cost', 12, 2)->change();
            $table->decimal('selling_price', 12, 2)->change();
            $table->unsignedInteger('reorder_point')->default(0)->change();
        });
    }
};
