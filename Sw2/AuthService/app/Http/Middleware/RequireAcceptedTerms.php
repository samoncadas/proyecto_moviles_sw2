<?php

namespace App\Http\Middleware;

use Closure;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireAcceptedTerms
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request -> user();

        if($user && !$user -> terms_accepted_at){
            return response() -> json([
                'success' => false,
                'code' => 'TERMS_NOT_ACCEPTED',
                'message' => 'Acepta los términos de uso para crear o modificar contenido.'
            ], 428);
        }

        if ($request->isMethodSafe()) {
            return $next($request);
        }

        return DB::transaction(function () use ($request, $next, $user) {
            $active = User::whereKey($user->id)->sharedLock()->first();
            if (!$active || DB::table('account_deletions')->where('user_id', $user->id)->exists()) {
                return response()->json(['message' => 'La eliminación de la cuenta está en curso.'], 409);
            }
            return $next($request);
        });
    }
}