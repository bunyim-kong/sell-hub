<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DeactivateAccount extends Command
{
    protected $signature = 'sell-room:account-deactivate {email}';

    protected $description = 'Deactivate a Sell Room account and revoke its database sessions';

    public function handle(): int
    {
        $user = User::query()->where('email', strtolower($this->argument('email')))->first();

        if (! $user) {
            $this->error('Account not found.');

            return self::FAILURE;
        }

        $user->forceFill(['is_active' => false, 'remember_token' => null])->save();

        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))->table(config('session.table'))
                ->where('user_id', $user->getKey())->delete();
        }

        $this->info('Account deactivated.');

        return self::SUCCESS;
    }
}
