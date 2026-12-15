<?php

namespace App\Http\Requests;

use App\Support\Money;
use Illuminate\Foundation\Http\FormRequest;

class StoreSaleRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'request_key' => ['required', 'uuid'],
            'items' => ['required', 'array', 'list', 'min:1', 'max:100'],
            'items.*' => ['required', 'array:product_id,quantity,expected_unit_price'],
            'items.*.product_id' => ['required', 'integer', 'min:1'],
            'items.*.quantity' => ['required', 'integer', 'between:1,2147483647'],
            'items.*.expected_unit_price' => Money::RULES,
            'note' => ['nullable', 'string', 'max:500'],
            'invoice_number' => ['nullable', 'string', 'max:60'],
            'total' => ['missing'],
        ];
    }
}
