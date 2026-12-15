<?php

namespace App\Console\Commands;

use App\Models\Activity;
use App\Models\Product;
use App\Models\User;
use App\Services\ReceiveStock;
use App\Support\Money;
use App\Support\ProductRules;
use Illuminate\Console\Command;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ImportOpeningStock extends Command
{
    private const COLUMNS = ['code', 'name', 'name_km', 'opening_quantity', 'unit_cost', 'selling_price', 'reorder_point'];

    protected $signature = 'sell-room:import-opening-stock {csv} {admin : Email of an active admin} {--apply : Save the validated catalog and opening stock}';

    protected $description = 'Validate verified opening stock from a CSV or import it in one transaction';

    public function handle(ReceiveStock $receive): int
    {
        $actor = User::query()->where('email', strtolower($this->argument('admin')))
            ->where('role', 'admin')->where('is_active', true)->first();

        if (! $actor) {
            $this->error('An active admin account is required.');

            return self::FAILURE;
        }

        try {
            $rows = $this->readCatalog($this->argument('csv'));
            $codes = array_column($rows, 'code');

            if (Product::query()->whereIn('code', $codes)->exists()) {
                $this->error('The catalog includes a product code that already exists. No products were imported.');

                return self::FAILURE;
            }

            if (! $this->option('apply')) {
                $this->info(count($rows).' products validated. Use --apply to import them.');

                return self::SUCCESS;
            }

            DB::transaction(function () use ($rows, $actor, $receive): void {
                foreach ($rows as $row) {
                    $product = Product::create(Arr::except($row, 'opening_quantity'));
                    Activity::record('product.created', $product, $actor, ['source' => 'opening_stock_import']);

                    if ($row['opening_quantity'] > 0) {
                        $receive($actor, [
                            'request_key' => Str::uuid()->toString(),
                            'product_id' => $product->id,
                            'quantity' => $row['opening_quantity'],
                            'unit_cost' => $row['unit_cost'],
                            'note' => 'Verified opening stock',
                        ], opening: true);
                    }
                }
            }, 5);
        } catch (ValidationException $exception) {
            foreach ($exception->errors() as $messages) {
                $this->error(implode(' ', $messages));
            }

            return self::FAILURE;
        } catch (UniqueConstraintViolationException) {
            $this->error('A product code was created during the import. No products were imported.');

            return self::FAILURE;
        }

        $this->info(count($rows).' products imported.');

        return self::SUCCESS;
    }

    private function readCatalog(string $path): array
    {
        $file = is_file($path) && is_readable($path) ? fopen($path, 'rb') : false;

        if ($file === false) {
            throw ValidationException::withMessages(['csv' => 'The CSV file could not be read.']);
        }

        try {
            $header = fgetcsv($file, escape: '');
            if (is_array($header)) {
                $header[0] = Str::replaceStart("\xEF\xBB\xBF", '', $header[0] ?? '');
            }

            if ($header !== self::COLUMNS) {
                throw ValidationException::withMessages(['csv' => 'The CSV header must be '.implode(', ', self::COLUMNS).'.']);
            }

            $rows = [];
            $line = 1;
            $rules = ProductRules::fields() + ['opening_quantity' => ['required', 'integer', 'between:0,2147483647']];

            while (($fields = fgetcsv($file, escape: '')) !== false) {
                $line++;
                if ($fields === [null]) {
                    continue;
                }

                if (count($fields) !== count(self::COLUMNS) || ! mb_check_encoding($fields, 'UTF-8')) {
                    throw ValidationException::withMessages(['csv' => "CSV row $line must contain seven UTF-8 fields."]);
                }

                $row = array_combine(self::COLUMNS, array_map('trim', $fields));
                $row['code'] = Str::upper($row['code']);
                $row['name_km'] = $row['name_km'] === '' ? null : $row['name_km'];
                $validator = Validator::make($row, $rules);

                if ($validator->fails()) {
                    throw ValidationException::withMessages(['csv' => "CSV row $line. ".$validator->errors()->first()]);
                }

                $quantity = (int) $row['opening_quantity'];
                if ($quantity > 0 && Money::cents($row['unit_cost']) > intdiv(Money::MAX_CENTS, $quantity)) {
                    throw ValidationException::withMessages(['csv' => "The opening stock value on CSV row $line exceeds the supported amount."]);
                }

                if (isset($rows[$row['code']])) {
                    throw ValidationException::withMessages(['csv' => "CSV row $line repeats a product code."]);
                }

                $rows[$row['code']] = $validator->validated();
            }

            if ($rows === []) {
                throw ValidationException::withMessages(['csv' => 'The CSV has no product rows.']);
            }

            return array_values($rows);
        } finally {
            fclose($file);
        }
    }
}
