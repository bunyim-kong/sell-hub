<?php

namespace App\Support;

final class ProductRules
{
    public static function fields(): array
    {
        return [
            'code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:150'],
            'name_km' => ['nullable', 'string', 'max:150'],
            'unit_cost' => Money::RULES,
            'selling_price' => Money::RULES,
            'reorder_point' => ['required', 'integer', 'min:0', 'max:4294967295'],
        ];
    }
}
