<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Staff accounts. Customers manage their own account.
 */
class UserController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->staff()->orderBy('name')->get()->map($this->present(...))]);
    }

    /**
     * The new member chooses a password through the link they receive by email.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $user = new User([...$data, 'password' => Str::random(40)]);
        $user->forceFill(['role' => $data['role'], 'active' => $data['active'] ?? true])->save();
        Password::sendResetLink(['email' => $user->email]);

        return response()->json(['data' => $this->present($user)], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = $this->staff()->findOrFail($id);
        $data = $this->validated($request, $user);
        $user->fill($data)->forceFill(array_intersect_key($data, ['role' => 1, 'active' => 1]));

        if ($user->role !== Role::Admin || ! $user->active) {
            $this->keepOneAdmin($user);
        }

        $user->save();

        return response()->json(['data' => $this->present($user)]);
    }

    public function destroy(int $id): Response
    {
        $user = $this->staff()->findOrFail($id);
        $this->keepOneAdmin($user);
        $user->tokens()->delete();
        $user->delete();

        return response()->noContent();
    }

    /**
     * @return Builder<User>
     */
    private function staff(): Builder
    {
        return User::query()->whereIn('role', Role::staffValues());
    }

    private function keepOneAdmin(User $except): void
    {
        abort_unless(
            User::where('role', Role::Admin)->where('active', true)->whereKeyNot($except->id)->exists(),
            409,
            __('shop.last_admin'),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, ?User $user = null): array
    {
        $required = $user ? 'sometimes' : 'required';

        return $request->validate([
            'name' => [$required, 'string', 'max:255'],
            'email' => [$required, 'email', 'max:255', Rule::unique('users')->ignore($user)],
            'role' => [$required, Rule::in(Role::staffValues())],
            'active' => ['sometimes', 'boolean'],
            'locale' => ['sometimes', Rule::in(config('shop.locales'))],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(User $user): array
    {
        return $user->only(['id', 'name', 'email', 'locale', 'role', 'active', 'created_at']);
    }
}
