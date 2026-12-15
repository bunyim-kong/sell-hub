<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('name_km', 150)->nullable();
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->string('invoice_number', 60)->nullable()->index();
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->string('product_name_km_snapshot', 150)->nullable();
        });

        Schema::table('stock_receipts', function (Blueprint $table) {
            $table->string('product_name_km_snapshot', 150)->nullable();
            $table->enum('kind', ['purchase', 'opening'])->default('purchase');
        });
    }

    public function down(): void
    {
        Schema::table('stock_receipts', function (Blueprint $table) {
            $table->dropColumn(['product_name_km_snapshot', 'kind']);
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->dropColumn('product_name_km_snapshot');
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->dropIndex(['invoice_number']);
            $table->dropColumn('invoice_number');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('name_km');
        });
    }
};
