<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProductIndexRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:150'],
            'catalog' => ['sometimes', Rule::in(['active', 'archived'])],
            'status' => ['nullable', Rule::in(['in_stock', 'low_stock', 'out_of_stock'])],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
