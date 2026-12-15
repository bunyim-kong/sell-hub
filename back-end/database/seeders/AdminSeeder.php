<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public const DEMO_EMAIL = 'admin@example.test';

    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            return;
        }

        User::query()->firstOrCreate(
            ['email' => self::DEMO_EMAIL],
            [
                'name' => 'Demo Admin',
                'role' => 'admin',
                'password' => 'SellRoomDemo2026!',
            ],
        );
    }
}
