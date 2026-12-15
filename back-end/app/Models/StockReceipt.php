<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'reference', 'request_key', 'request_hash', 'product_id', 'user_id', 'quantity',
    'unit_cost', 'total', 'product_code_snapshot', 'product_name_snapshot', 'received_at', 'note', 'product_name_km_snapshot', 'kind',
])]
#[Hidden(['request_hash'])]
class StockReceipt extends Model
{
    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'unit_cost' => 'decimal:2',
            'total' => 'decimal:2',
            'received_at' => 'datetime',
        ];
    }
}
