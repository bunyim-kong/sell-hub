<?php

namespace App\Support;

final class ProductRules
{
    public static function fields(bool $allowMissingDetails = false): array
    {
        $money = Money::RULES;
        $reorder = ['required', 'integer', 'min:0', 'max:4294967295'];
        if ($allowMissingDetails) {
            $money[0] = 'nullable';
            $reorder[0] = 'nullable';
        }

        return [
            'code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:150'],
            'name_km' => ['nullable', 'string', 'max:150'],
            'unit_cost' => $money,
            'selling_price' => $money,
            'reorder_point' => $reorder,
        ];
    }
}
