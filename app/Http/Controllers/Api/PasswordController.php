<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

class PasswordController extends Controller
{
    /**
     * Same answer whether the account exists or not.
     */
    public function forgot(Request $request): Response
    {
        Password::sendResetLink($request->validate(['email' => ['required', 'email']]));

        return response()->noContent();
    }

    public function reset(Request $request): Response
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::defaults()],
        ]);

        $status = Password::reset($data, function (User $user, string $password): void {
            $user->update(['password' => $password]);
            $user->tokens()->delete();
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => __('shop.reset_link_expired')]);
        }

        return response()->noContent();
    }
}
