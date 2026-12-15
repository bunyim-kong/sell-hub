<?php

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('inventory', fn (User $user): bool => $user->can('viewAny', Product::class));
Broadcast::channel('reports', fn (User $user): bool => $user->can('manage', Product::class));
