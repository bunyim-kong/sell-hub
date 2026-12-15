<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['event', 'subject_type', 'subject_id', 'causer_id', 'properties'])]
class Activity extends Model
{
    protected $table = 'activity_log';

    public static function record(string $event, Model $subject, User $actor, array $properties = []): void
    {
        self::create([
            'event' => $event,
            'subject_type' => $subject->getMorphClass(),
            'subject_id' => $subject->getKey(),
            'causer_id' => $actor->getKey(),
            'properties' => $properties ?: null,
        ]);
    }

    protected function casts(): array
    {
        return ['properties' => 'array'];
    }
}
