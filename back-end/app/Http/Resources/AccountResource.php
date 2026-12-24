<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class AccountResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            ...$this->resource->only(['id', 'name', 'email', 'role', 'theme', 'locale', 'palette']),
            'created_at' => $this->created_at?->toDateString(),
            'photo_url' => $this->profile_photo_path
                ? route('profile.photo', ['v' => basename($this->profile_photo_path)], absolute: false)
                : null,
        ];
    }
}
