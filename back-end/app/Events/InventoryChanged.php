<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

final class InventoryChanged implements ShouldBroadcast, ShouldDispatchAfterCommit, ShouldRescue
{
    public function __construct(
        public readonly int $productId,
        public readonly int $movementId,
    ) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('inventory')];
    }

    public function broadcastWhen(): bool
    {
        return config('broadcasting.default') === 'reverb';
    }
}
