<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class Money
{
    public const MAX_CENTS = 999_999_999_999;

    public const RULES = ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'];

    public static function cents(string|int|float $amount): int
    {
        [$dollars, $fraction] = array_pad(explode('.', (string) $amount, 2), 2, '');

        return (int) $dollars * 100 + (int) str_pad($fraction, 2, '0');
    }

    public static function decimal(int $cents): string
    {
        return sprintf('%d.%02d', intdiv($cents, 100), $cents % 100);
    }

    public static function lineTotal(int $unitCents, int $quantity, string $field): int
    {
        if ($unitCents > intdiv(self::MAX_CENTS, $quantity)) {
            throw ValidationException::withMessages([$field => 'The total exceeds the supported amount.']);
        }

        return $unitCents * $quantity;
    }

    public static function centsExpression(string $column): string
    {
        // SQLite uses numeric affinity for DECIMAL. Convert stored values before summing.
        return DB::getDriverName() === 'sqlite'
            ? "CAST(REPLACE(printf('%.2f', $column), '.', '') AS INTEGER)"
            : "($column * 100)";
    }
}
