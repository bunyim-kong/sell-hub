<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['reference', 'request_key', 'request_hash', 'user_id', 'total', 'sold_at', 'note', 'invoice_number'])]
#[Hidden(['request_hash'])]
class Sale extends Model
{
    public const UPDATED_AT = null;

    public function items(): HasMany
    {
        return $this->hasMany(SaleItem::class)->orderBy('sale_items.id');
    }

    protected function casts(): array
    {
        return [
            'total' => 'decimal:2',
            'sold_at' => 'datetime',
        ];
    }
}
