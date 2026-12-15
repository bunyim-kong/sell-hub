<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        if (config('broadcasting.default') === 'reverb') {
            require base_path('routes/channels.php');
        }

        RateLimiter::for('sell-room-login', function (Request $request): array {
            $email = $request->input('email');
            $account = is_string($email) ? hash('sha256', strtolower($email)) : 'invalid';

            return [
                Limit::perMinute(30)->by('ip:'.$request->ip()),
                Limit::perMinute(5)->by('account:'.$account),
            ];
        });

        RateLimiter::for('sell-room-register', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));
    }
}
