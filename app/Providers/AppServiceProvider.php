<?php

namespace App\Providers;

use App\Enums\Permission;
use App\Models\User;
use App\Services\Payments\PaymentGateway;
use App\Services\Payments\SimulatedGateway;
use App\Services\Payments\StripeGateway;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PaymentGateway::class, function (): PaymentGateway {
            if (config('payments.driver') === 'stripe') {
                return new StripeGateway;
            }

            throw_if($this->app->isProduction(), RuntimeException::class, 'PAYMENT_DRIVER must be "stripe" in production.');

            return new SimulatedGateway;
        });
    }

    public function boot(): void
    {
        Model::preventLazyLoading($this->app->runningUnitTests());
        Password::defaults(fn (): Password => Password::min(10));

        foreach (Permission::cases() as $permission) {
            Gate::define($permission->value, fn (User $user): bool => $user->hasPermission($permission));
        }

        ResetPassword::createUrlUsing(fn (User $user, string $token): string => url(
            ($user->role->isStaff() ? '/admin/passwort' : '/passwort').'?'.http_build_query(['token' => $token, 'email' => $user->email]),
        ));

        RateLimiter::for('login', fn (Request $request): array => [
            Limit::perMinute(5)->by(strtolower($request->string('email')).'|'.$request->ip()),
            Limit::perMinute(30)->by($request->ip()),
        ]);
        RateLimiter::for('checkout', fn (Request $request): Limit => Limit::perMinute(10)->by($request->ip()));
        RateLimiter::for('quote', fn (Request $request): Limit => Limit::perMinute(60)->by($request->ip()));
        RateLimiter::for('tracking', fn (Request $request): Limit => Limit::perMinute(60)->by($request->ip()));
    }
}
