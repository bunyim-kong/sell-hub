<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\OpeningStockImport as Importer;
use Generator;
use Illuminate\Console\Command;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ImportOpeningStock extends Command
{
    protected $signature = 'sell-room:import-opening-stock {csv} {admin : Email of an active admin} {--apply : Save the validated catalog and opening stock}';

    protected $description = 'Validate verified opening stock from a CSV or import it in one transaction';

    public function handle(Importer $importer): int
    {
        $actor = User::query()->where('email', strtolower($this->argument('admin')))
            ->where('role', 'admin')->where('is_active', true)->first();

        if (! $actor) {
            $this->error('An active admin account is required.');

            return self::FAILURE;
        }

        try {
            $rows = $importer->validateRows($this->readCatalog($this->argument('csv')), 'csv', 'CSV');

            if (! $this->option('apply')) {
                $importer->ensureNewCodes($rows, 'csv');
                $this->info(count($rows).' products validated. Use --apply to import them.');

                return self::SUCCESS;
            }

            $importer->import($rows, $actor, 'csv');
        } catch (ValidationException $exception) {
            foreach ($exception->errors() as $messages) {
                $this->error(implode(' ', $messages));
            }

            return self::FAILURE;
        }

        $this->info(count($rows).' products imported.');

        return self::SUCCESS;
    }

    private function readCatalog(string $path): Generator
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

            if ($header !== Importer::COLUMNS) {
                throw ValidationException::withMessages(['csv' => 'The CSV header must be '.implode(', ', Importer::COLUMNS).'.']);
            }

            $line = 1;
            while (($fields = fgetcsv($file, escape: '')) !== false) {
                yield ++$line => $fields;
            }
        } finally {
            fclose($file);
        }
    }
}
