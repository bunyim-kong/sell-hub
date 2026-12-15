<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sales', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 40)->unique();
            $table->uuid('request_key')->unique();
            $table->char('request_hash', 64);
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->decimal('total', 12, 2);
            $table->dateTime('sold_at')->index();
            $table->string('note', 500)->nullable();
            $table->timestamp('created_at');
        });

        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price', 12, 2);
            $table->decimal('line_total', 12, 2);
            $table->string('product_code_snapshot', 40);
            $table->string('product_name_snapshot', 150);
            $table->timestamp('created_at');
            $table->unique(['sale_id', 'product_id']);
        });

        Schema::create('stock_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 40)->unique();
            $table->uuid('request_key')->unique();
            $table->char('request_hash', 64);
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->decimal('unit_cost', 12, 2);
            $table->decimal('total', 12, 2);
            $table->string('product_code_snapshot', 40);
            $table->string('product_name_snapshot', 150);
            $table->dateTime('received_at')->index();
            $table->string('note', 500)->nullable();
            $table->timestamp('created_at');
            $table->index(['product_id', 'received_at']);
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('sale_item_id')->nullable()->unique()->constrained();
            $table->foreignId('stock_receipt_id')->nullable()->unique()->constrained();
            $table->integer('quantity_delta');
            $table->unsignedInteger('balance_after');
            $table->timestamp('created_at');
            $table->index(['product_id', 'id']);
        });

        Schema::create('activity_log', function (Blueprint $table) {
            $table->id();
            $table->string('event', 60);
            $table->string('subject_type');
            $table->unsignedBigInteger('subject_id');
            $table->foreignId('causer_id')->constrained('users')->restrictOnDelete();
            $table->json('properties')->nullable();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE products ADD CONSTRAINT products_prices_nonnegative CHECK (unit_cost >= 0 AND selling_price >= 0)');
            DB::statement('ALTER TABLE sales ADD CONSTRAINT sales_total_nonnegative CHECK (total >= 0)');
            DB::statement('ALTER TABLE sale_items ADD CONSTRAINT sale_items_values_valid CHECK (quantity > 0 AND unit_price >= 0 AND line_total >= 0)');
            DB::statement('ALTER TABLE stock_receipts ADD CONSTRAINT stock_receipts_values_valid CHECK (quantity > 0 AND unit_cost >= 0 AND total >= 0)');
            DB::statement('ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_source_valid CHECK (
                (sale_item_id IS NOT NULL AND stock_receipt_id IS NULL AND quantity_delta < 0)
                OR (sale_item_id IS NULL AND stock_receipt_id IS NOT NULL AND quantity_delta > 0)
            )');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_log');
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('stock_receipts');
        Schema::dropIfExists('sale_items');
        Schema::dropIfExists('sales');

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE products DROP CHECK products_prices_nonnegative');
        }
    }
};
