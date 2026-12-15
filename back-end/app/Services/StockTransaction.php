<?php

namespace App\Services;

use App\Models\Product;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

final class StockTransaction
{
    /**
     * @template T of Model
     *
     * @param  class-string<T>  $record
     * @param  array<int, int>  $productIds
     * @param  Closure(Collection<int, Product>, string): T  $write
     * @return T
     */
    public function run(string $record, User $actor, string $key, array $payload, array $productIds, Closure $write): Model
    {
        $hash = hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR));

        $findReplay = function () use ($record, $actor, $key, $hash): ?Model {
            $existing = $record::query()->useWritePdo()->where('request_key', $key)->first();

            if ($existing && ((int) $existing->user_id !== $actor->getKey() || ! hash_equals($existing->request_hash, $hash))) {
                abort(409, 'This request key has already been used for a different transaction.');
            }

            return $existing;
        };

        try {
            return DB::transaction(function () use ($productIds, $findReplay, $write, $hash) {
                $products = Product::query()->whereIntegerInRaw('id', $productIds)
                    ->orderBy('id')->lockForUpdate()->get()->keyBy('id');

                return $findReplay() ?? $write($products, $hash);
            }, 5);
        } catch (UniqueConstraintViolationException $exception) {
            // Requests with disjoint products can race for the same request key.
            return $findReplay() ?? throw $exception;
        }
    }
}
