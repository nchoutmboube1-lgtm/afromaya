<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * The website uses the session cookie. The app sends "device_name" and gets a token instead.
 */
class AccountController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users'],
            'phone' => ['nullable', 'string', 'max:40'],
            'password' => ['required', 'confirmed', Password::defaults()],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $user = User::create([...collect($data)->except('device_name')->all(), 'locale' => app()->getLocale()]);

        return $this->signIn($request, $user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        return $this->signIn($request, $this->checkCredentials($request));
    }

    public function staffLogin(Request $request): JsonResponse
    {
        $user = $this->checkCredentials($request);

        if (! $user->role->isStaff()) {
            $this->refuse();
        }

        return $this->signIn($request, $user);
    }

    public function logout(Request $request): Response
    {
        $token = $request->user()->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        } else {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => self::present($request->user())]);
    }

    public function orders(Request $request): AnonymousResourceCollection
    {
        return OrderResource::collection(
            $request->user()->orders()->with(['items', 'events', 'feedback', 'delivery'])->latest()->paginate(20),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private static function present(User $user): array
    {
        return [
            ...$user->only(['name', 'email', 'phone', 'locale', 'role']),
            'permissions' => array_column($user->role->permissions(), 'value'),
        ];
    }

    private function checkCredentials(Request $request): User
    {
        $data = $request->validate(['email' => ['required', 'string'], 'password' => ['required', 'string']]);
        $user = User::firstWhere('email', $data['email']);

        if (! $user || ! Hash::check($data['password'], $user->password) || ! $user->active) {
            $this->refuse();
        }

        return $user;
    }

    private function refuse(): never
    {
        throw ValidationException::withMessages(['email' => __('shop.login_failed')]);
    }

    private function signIn(Request $request, User $user, int $status = 200): JsonResponse
    {
        $data = self::present($user);

        if ($request->filled('device_name')) {
            $data['token'] = $user->createToken($request->string('device_name')->limit(100, '')->value())->plainTextToken;
        } else {
            abort_unless($request->hasSession(), 400, 'device_name is required outside the website.');
            Auth::guard('web')->login($user, $request->boolean('remember'));
            $request->session()->regenerate();
        }

        return response()->json(['data' => $data], $status);
    }
}
