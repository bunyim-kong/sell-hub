<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Product;
use App\Models\User;
use App\Support\Money;
use App\Support\ProductRules;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class OpeningStockImport
{
    public const COLUMNS = ['code', 'name', 'name_km', 'opening_quantity', 'unit_cost', 'selling_price', 'reorder_point'];

    public function __construct(private ReceiveStock $receive) {}

    public function validateRows(iterable $records, string $field, string $format, bool $allowMissingDetails = false): array
    {
        $rows = [];
        $rules = ProductRules::fields($allowMissingDetails) + ['opening_quantity' => ['required', 'integer', 'between:0,2147483647']];

        foreach ($records as $line => $fields) {
            if ($fields === [null]) {
                continue;
            }

            if (count($fields) !== count(self::COLUMNS) || ! mb_check_encoding($fields, 'UTF-8')) {
                throw ValidationException::withMessages([$field => "$format row $line must contain seven UTF-8 fields."]);
            }

            $row = array_combine(self::COLUMNS, array_map(static fn ($value): string => trim((string) $value), $fields));
            $row['code'] = Str::upper($row['code']);
            $row['name_km'] = $row['name_km'] === '' ? null : $row['name_km'];
            if ($allowMissingDetails) {
                $row['code'] = $row['code'] === '' ? 'IMP-'.Str::ulid() : $row['code'];
                foreach (['unit_cost', 'selling_price', 'reorder_point'] as $column) {
                    $row[$column] = $row[$column] === '' ? null : $row[$column];
                }
            }
            $validator = Validator::make($row, $rules);

            if ($validator->fails()) {
                throw ValidationException::withMessages([$field => "$format row $line. ".$validator->errors()->first()]);
            }

            $quantity = (int) $row['opening_quantity'];
            if ($quantity > 0 && $row['unit_cost'] !== null && Money::cents($row['unit_cost']) > intdiv(Money::MAX_CENTS, $quantity)) {
                throw ValidationException::withMessages([$field => "The opening stock value on $format row $line exceeds the supported amount."]);
            }

            if (isset($rows[$row['code']])) {
                throw ValidationException::withMessages([$field => "$format row $line repeats a product code."]);
            }

            $rows[$row['code']] = $validator->validated();
        }

        if ($rows === []) {
            throw ValidationException::withMessages([$field => "The $format has no product rows."]);
        }

        return array_values($rows);
    }

    public function ensureNewCodes(array $rows, string $field): void
    {
        $code = Product::query()->whereIn('code', array_column($rows, 'code'))->orderBy('id')->value('code');

        if ($code !== null) {
            throw ValidationException::withMessages([$field => "Product code $code already exists. No products were imported."]);
        }
    }

    public function import(array $rows, User $actor, string $field): void
    {
        $this->ensureNewCodes($rows, $field);

        try {
            DB::transaction(function () use ($rows, $actor): void {
                foreach ($rows as $row) {
                    $product = Product::create(Arr::except($row, 'opening_quantity'));
                    Activity::record('product.created', $product, $actor, ['source' => 'opening_stock_import']);

                    if ((int) $row['opening_quantity'] > 0) {
                        ($this->receive)($actor, [
                            'request_key' => Str::uuid()->toString(),
                            'product_id' => $product->id,
                            'quantity' => $row['opening_quantity'],
                            'unit_cost' => $row['unit_cost'],
                            'note' => 'Verified opening stock',
                        ], opening: true);
                    }
                }
            }, 5);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([$field => 'A product code was created during the import. No products were imported.']);
        }
    }
}
