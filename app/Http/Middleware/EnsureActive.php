<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureActive
{
    /**
     * A deactivated account loses access at once, even with an open session or token.
     */
    public function handle(Request $request, Closure $next, string $audience = 'any'): Response
    {
        $user = $request->user();

        abort_unless($user?->active, 401);
        abort_if($audience === 'staff' && ! $user->role->isStaff(), 403);

        return $next($request);
    }
}
