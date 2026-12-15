<?php

namespace App\Policies;

use App\Models\User;

class ProductPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->is_active && in_array($user->role, ['staff', 'admin'], true);
    }

    public function manage(User $user): bool
    {
        return $user->is_active && $user->role === 'admin';
    }
}
