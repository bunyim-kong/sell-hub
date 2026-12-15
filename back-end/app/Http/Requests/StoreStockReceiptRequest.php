<?php

namespace App\Http\Requests;

use App\Support\Money;
use Illuminate\Foundation\Http\FormRequest;

class StoreStockReceiptRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'request_key' => ['required', 'uuid'],
            'product_id' => ['required', 'integer', 'min:1'],
            'quantity' => ['required', 'integer', 'between:1,2147483647'],
            'unit_cost' => Money::RULES,
            'note' => ['nullable', 'string', 'max:500'],
            'total' => ['missing'],
        ];
    }
}
