<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreateAccount extends Command
{
    protected $signature = 'sell-room:account-create {email} {--admin : Provision an admin account}';

    protected $description = 'Provision a staff or admin account from a trusted terminal';

    public function handle(): int
    {
        if (! $this->input->isInteractive()) {
            $this->error('Use an interactive terminal to provision an account.');

            return self::FAILURE;
        }

        $password = $this->secret('Password', false);
        $validator = Validator::make([
            'email' => strtolower($this->argument('email')),
            'name' => $this->ask('Name'),
            'password' => $password,
            'password_confirmation' => $this->secret('Confirm password', false),
        ], [
            'email' => ['required', 'email', 'max:254', 'unique:users,email'],
            'name' => ['required', 'string', 'max:120'],
            'password' => ['required', 'string', 'confirmed', Password::min(12), 'max:72'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $user = new User($validator->safe()->only(['name', 'email', 'password']));

        if ($this->option('admin')) {
            $user->role = 'admin';
        }

        $user->save();
        $this->info('Account created.');

        return self::SUCCESS;
    }
}
