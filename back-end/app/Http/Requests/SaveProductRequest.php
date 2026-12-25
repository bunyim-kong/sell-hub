<?php

namespace App\Http\Requests;

use App\Models\Product;
use App\Support\ProductRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SaveProductRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $code = $this->input('code');

        if (is_string($code)) {
            $this->merge(['code' => Str::upper($code)]);
        }
    }

    public function rules(): array
    {
        $code = Rule::unique(Product::class);
        $product = $this->route('product');

        if ($product instanceof Product) {
            $code->ignore($product);
        }

        $rules = ProductRules::fields(allowMissingDetails: $product instanceof Product);
        $rules['code'][] = $code;

        if ($product instanceof Product) {
            $rules = array_map(fn (array $field): array => ['sometimes', ...$field], $rules);
        }

        return $rules + [
            'stock_quantity' => ['missing'],
            'is_active' => ['missing'],
        ];
    }
}
