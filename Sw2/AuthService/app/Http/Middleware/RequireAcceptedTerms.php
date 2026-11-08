<?php

namespace App\Http\Middleware;

use Closure;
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

        return $next($request);
    }
}