<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['product_id', 'user_id', 'sale_item_id', 'stock_receipt_id', 'quantity_delta', 'balance_after'])]
class StockMovement extends Model
{
    public const UPDATED_AT = null;
}
