<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

final class SalesRecorded implements ShouldBroadcast, ShouldDispatchAfterCommit, ShouldRescue
{
    public function __construct(public readonly int $saleId) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('reports')];
    }

    public function broadcastWhen(): bool
    {
        return config('broadcasting.default') === 'reverb';
    }
}
