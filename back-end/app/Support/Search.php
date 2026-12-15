<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder;

final class Search
{
    /** @param list<string> $columns */
    public static function contains(Builder|EloquentBuilder $query, array $columns, string $term): void
    {
        $pattern = '%'.strtr($term, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';

        $query->where(function (Builder|EloquentBuilder $search) use ($columns, $pattern) {
            foreach ($columns as $column) {
                $search->orWhereRaw("LOWER($column) LIKE LOWER(?) ESCAPE '!'", [$pattern]);
            }
        });
    }
}
