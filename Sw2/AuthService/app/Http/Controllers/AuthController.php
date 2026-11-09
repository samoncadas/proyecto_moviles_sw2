<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use App\Models\Role;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Validator;
use Tymon\JWTAuth\Facades\JWTAuth;
use Tymon\JWTAuth\Exceptions\JWTException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use App\Models\EmailVerificationCode;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use App\Models\PasswordResetCode;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $validator = Validator::make($request-> all(),[
            'name' => 'required|string|max:100',
            'email' => 'required|string|email|unique:users',
            'password' => 'required|string|min:8',
            'accepted_terms' => 'required|accepted',
        ]);

        if($validator->fails()){
            return response()->json([
                'succes' => false,
                'errors' => $validator->errors()
            ], 422);
        }

        $userRole = Role::where('name', 'user') -> first();

        try{
            $user = DB::transaction(function () use ($request, $userRole){
                $user = User::create([
                    'name' => $request -> name,
                    'email' => strtolower(trim($request -> email)),
                    'password' => Hash::make($request -> password),
                    'role_id' => $userRole -> id,
                    'terms_accepted_at' => now(),
                ]);

                $this -> sendVerificationCode($user);

                return $user;
            });
        } catch (\Throwable $error){
            return response() -> json([
                'success' => false,
                'message' => 'No se pudo enviar el código. Revisa el correo e inténtalo de nuevo.'
            ], 503);
        }

        return response() -> json([
            'success' => true,
            'needs_email_verification' => true,
            'email' => $user -> email,
            'message' => 'Te enviamos un código de verificación a tu correo.'
        ], 201);
    }

    public function login(Request $request)
    {
        $validator = Validator::make($request-> all(),[
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        if($validator->fails()){
            return response()->json([
                'succes' => false,
                'errors' => $validator->errors()
            ], 422);
        }

        $credentials = $request->only('email', 'password');

        try{
            if(!$token = JWTAuth::attempt($credentials)){
                return response()->json([
                    'succes' => false,
                    'message' => 'Credenciales Incorrectas'
                ], 401);
            }
        } catch(JWTException $e){
            return response()->json([
                'succes' => false,
                'message' => 'No se pudo generar el token'
            ], 500);
        }

         $user = Auth::user();

        if(!$user -> email_verified_at) {
            JWTAuth::setToken($token) -> invalidate();

            return response() -> json([
                'success' => false,
                'code' => 'EMAIL_NOT_VERIFIED',
                'message' => 'Verifica tu correo antes de iniciar sesión.'
            ], 403);
        }

        return response()->json([
            'success' => true,
            'message' => 'Login exitoso',
            'token'   => $token,
            'user'    => [
                'id'    => $user->id,
                'name'  => $user->name,
                'email' => $user->email,
                'role'  => $user->role->name,
                'terms_accepted_at' => $user -> terms_accepted_at,
            ]
        ]);
    }

    public function logout(Request $request)
    {
        try {
            JWTAuth::invalidate(JWTAuth::getToken());
            return response()->json([
                'success' => true,
                'message' => 'Sesión cerrada correctamente'
            ]);
        } catch (JWTException $e) {
            return response()->json([
                'success' => false,
                'message' => 'No se pudo cerrar la sesión'
            ], 500);
        }
    }

    public function refresh()
    {
        try {
            $newToken = JWTAuth::refresh(JWTAuth::getToken());
            return response()->json([
                'success' => true,
                'token'   => $newToken
            ]);
        } catch (JWTException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Token inválido o expirado'
            ], 401);
        }
    }

    public function forgotPassword(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|email',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $email = strtolower(trim($request->email));
        $key = 'password-reset-code:' . hash('sha256', $email);

        if (RateLimiter::tooManyAttempts($key, 1)) {
            return response()->json([
                'success' => false,
                'message' => 'Espera un minuto antes de solicitar otro código.',
            ], 429);
        }

        RateLimiter::hit($key, 60);

        $user = User::where('email', $email)->first();

        if ($user) {
            try {
                $code = str_pad(
                    (string) random_int(0, 999999),
                    6,
                    '0',
                    STR_PAD_LEFT
                );

                PasswordResetCode::updateOrCreate(
                    ['email' => $email],
                    [
                        'code_hash' => Hash::make($code),
                        'expires_at' => now()->addMinutes(10),
                        'attempts' => 0,
                        'last_sent_at' => now(),
                    ]
                );

                Mail::raw(
                    "Tu código para restablecer la contraseña de ChordLyrics es: {$code}\n\nEl código vence en 10 minutos.",
                    function ($message) use ($email) {
                        $message
                            ->to($email)
                            ->subject('Recupera tu contraseña de ChordLyrics');
                    }
                );
            } catch (\Throwable $error) {
                return response()->json([
                    'success' => false,
                    'message' => 'No se pudo enviar el código. Inténtalo de nuevo más tarde.',
                ], 503);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Si existe una cuenta con ese correo, enviaremos un código.',
        ]);
    }

    public function deleteAccount(Request $request)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'No se encontró la cuenta autenticada.',
            ], 401);
        }

        $recipient = User::query()
            ->join('roles', 'users.role_id', '=', 'roles.id')
            ->where('users.id', '!=', $user->id)
            ->orderByRaw(
                "CASE roles.name WHEN 'admin' THEN 0 WHEN 'user' THEN 1 ELSE 2 END"
            )
            ->orderBy('users.created_at')
            ->orderBy('users.id')
            ->select('users.*')
            ->first();

        $deleteWithoutRecipient = !$recipient;

        $headers = [
            'Authorization' => env('SERVICE_TOKEN'),
        ];

        try {
                        $groupDeletionPayload = [
                'delete_orphaned_groups' => !$deleteWithoutRecipient,
                'delete_all_owned_groups' => $deleteWithoutRecipient,
            ];

            $groupPlanResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->asJson()
                ->post(
                    rtrim(env('GROUP_SERVICE_URL'), '/') .
                    '/users/' . $user->id . '/prepare-deletion/',
                    array_merge($groupDeletionPayload, ['dry_run' => true])
                );

            if (!$groupPlanResponse->successful()) {
                return response()->json([
                    'success' => false,
                    'message' => $groupPlanResponse->json('message')
                        ?? 'No se pudieron revisar los grupos de la cuenta.',
                ], $groupPlanResponse->status() === 409 ? 409 : 503);
            }

            $deletedGroupIds = $groupPlanResponse->json('deleted_group_ids', []);

            $collectionCleanupResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->asJson()
                ->send(
                    'DELETE',
                    rtrim(env('COLLECTION_SERVICE_URL'), '/') .
                    '/internal/delete-user-content/' . $user->id,
                    [
                        'json' => [
                            'group_ids' => $deletedGroupIds,
                            'delete_personal' => $deleteWithoutRecipient,
                        ],
                    ]
                );

            if (!$collectionCleanupResponse->successful()) {
                return response()->json([
                    'success' => false,
                    'message' => 'No se pudieron limpiar las colecciones de la cuenta.',
                ], 503);
            }

            $groupResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->asJson()
                ->post(
                    rtrim(env('GROUP_SERVICE_URL'), '/') .
                    '/users/' . $user->id . '/prepare-deletion/',
                    $groupDeletionPayload
                );

            if (!$groupResponse->successful()) {
                return response()->json([
                    'success' => false,
                    'message' => $groupResponse->json('message')
                        ?? 'No se pudieron preparar los grupos de la cuenta.',
                ], $groupResponse->status() === 409 ? 409 : 503);
            }

            if ($recipient) {
                $groupCollectionsResponse = Http::timeout(15)
                    ->withHeaders($headers)
                    ->post(
                        rtrim(env('COLLECTION_SERVICE_URL'), '/') .
                        '/internal/anonymize-group-creators/' . $user->id
                    );

                if (!$groupCollectionsResponse->successful()) {
                    return response()->json([
                        'success' => false,
                        'message' => 'No se pudieron conservar las colecciones de grupo.',
                    ], 503);
                }

                $collectionResponse = Http::timeout(15)
                    ->withHeaders($headers)
                    ->post(
                        rtrim(env('COLLECTION_SERVICE_URL'), '/') .
                        '/internal/transfer-personal/' . $user->id,
                        ['to_user_id' => $recipient->id]
                    );

                if (!$collectionResponse->successful()) {
                    return response()->json([
                        'success' => false,
                        'message' => 'No se pudieron transferir las colecciones personales.',
                    ], 503);
                }

                $songResponse = Http::timeout(15)
                    ->withHeaders($headers)
                    ->post(
                        rtrim(env('SONG_SERVICE_URL'), '/') .
                        '/songs/users/' . $user->id . '/transfer',
                        ['to_user_id' => $recipient->id]
                    );

                if (!$songResponse->successful()) {
                    return response()->json([
                        'success' => false,
                        'message' => 'No se pudieron transferir las canciones.',
                    ], 503);
                }
            } else {
                $songResponse = Http::timeout(15)
                    ->withHeaders($headers)
                    ->send(
                        'DELETE',
                        rtrim(env('SONG_SERVICE_URL'), '/') .
                        '/songs/users/' . $user->id . '/delete'
                    );

                if (!$songResponse->successful()) {
                    return response()->json([
                        'success' => false,
                        'message' => 'No se pudieron borrar las canciones de la cuenta.',
                    ], 503);
                }
            }

            JWTAuth::invalidate(JWTAuth::getToken());

            DB::transaction(function () use ($user) {
                DB::table('password_reset_tokens')
                    ->where('email', $user->email)
                    ->delete();

                DB::table('content_reports')
                    ->where('target_type', 'user')
                    ->where('target_id', (string) $user->id)
                    ->update(['target_id' => 'deleted']);

                $user->delete();
            });

            return response()->json([
                'success' => true,
                'message' => $recipient
                    ? 'La cuenta se eliminó y su contenido fue transferido.'
                    : 'La cuenta se eliminó junto con su contenido personal y sus grupos.',
            ]);
        } catch (\Throwable $error) {
            return response()->json([
                'success' => false,
                'message' => 'No se pudo completar la eliminación. Puedes volver a intentarlo.',
            ], 503);
        }
    }

    public function acceptedTerms(Request $request)
    {
        $user = $request -> user();
        $user -> terms_accepted_at = now();
        $user -> save();

        return response() -> json([
            'success' => true,
            'terms_accepted_at' => $user -> terms_accepted_at,
        ]);
    }

    public function verifyEmail(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
            'code' => 'required|digits:6',
        ]);

        $email = strtolower(trim($data['email']));
        $user = User::where('email', $email)->first();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'El código o el correo no son válidos.',
            ], 422);
        }

        if ($user->email_verified_at) {
            return response()->json([
                'success' => false,
                'message' => 'Este correo ya está verificado. Inicia sesión.',
            ], 409);
        }

        $verification = EmailVerificationCode::where('user_id', $user->id)->first();

        if (!$verification || now()->greaterThan($verification->expires_at)) {
            if ($verification) {
                $verification->delete();
            }

            return response()->json([
                'success' => false,
                'message' => 'El código venció. Solicita uno nuevo.',
            ], 422);
        }

        if ($verification->attempts >= 5) {
            return response()->json([
                'success' => false,
                'message' => 'Superaste los intentos. Solicita un código nuevo.',
            ], 429);
        }

        if (!Hash::check($data['code'], $verification->code_hash)) {
            $verification->increment('attempts');

            return response()->json([
                'success' => false,
                'message' => 'El código ingresado no es correcto.',
            ], 422);
        }

        $user->email_verified_at = now();
        $user->save();
        $verification->delete();

        $token = JWTAuth::fromUser($user);

        return response()->json([
            'success' => true,
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->name,
                'terms_accepted_at' => $user->terms_accepted_at,
                'email_verified_at' => $user->email_verified_at,
            ],
        ]);
    }

    public function resendVerificationCode(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
        ]);

        $email = strtolower(trim($data['email']));
        $key = 'resend-email-code:' . hash('sha256', $email);

        if (RateLimiter::tooManyAttempts($key, 1)) {
            return response()->json([
                'success' => false,
                'message' => 'Espera un minuto antes de solicitar otro código.',
            ], 429);
        }

        RateLimiter::hit($key, 60);

        $user = User::where('email', $email)->first();

        if ($user && !$user->email_verified_at) {
            try {
                $this->sendVerificationCode($user);
            } catch (\Throwable $error) {
                return response()->json([
                    'success' => false,
                    'message' => 'No se pudo enviar el código. Inténtalo de nuevo más tarde.',
                ], 503);
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Si la cuenta requiere verificación, enviaremos un código.',
        ]);
    }

    private function sendVerificationCode(User $user): void
    {
        $code = str_pad(
            (string) random_int(0, 999999),
            6,
            '0',
            STR_PAD_LEFT
        );

        EmailVerificationCode::updateOrCreate(
            ['user_id' => $user->id],
            [
                'code_hash' => Hash::make($code),
                'expires_at' => now()->addMinutes(10),
                'attempts' => 0,
                'last_sent_at' => now(),
            ]
        );

        Mail::raw(
            "Tu código de verificación de ChordLyrics es: {$code}\n\nEl código vence en 10 minutos.",
            function ($message) use ($user) {
                $message
                    ->to($user->email)
                    ->subject('Verifica tu correo de ChordLyrics');
            }
        );
    }

    public function resetPasswordWithCode(Request $request)
    {
        $validator = Validator::make($request -> all(), [
            'email' => 'required|email',
            'code' => 'required|digits:6',
            'password' => 'required|string|min:8|confirmed',
        ]);

        if ($validator -> fails()) {
            return response() -> json([
                'success' => false,
                'errors' => $validator -> errors(),
            ], 422);
        }

        $email = strtolower(trim($request -> email));
        $resetCode = PasswordResetCode::where('email', $email) -> first();

        if(!$resetCode || now() -> greaterThan($resetCode -> expires_at)){
            if($resetCode){
                $resetCode -> delete();
            }

            return response() -> json([
                'success' => false,
                'message' => 'El código venció o no es válido. Solicita una nuevo.',
            ], 422);
        }

        if($resetCode -> attempts >= 5){
            return response() -> json([
                'success' => false,
                'message' => 'Superaste los intentos. Solicita un código nuevo.',
            ], 429);
        }

        if(!Hash::check($request -> code, $resetCode -> code_hash)) {
            $resetCode -> increment('attempts');

            return response() -> json([
                'success' => false,
                'message' => 'El código ingresado no es correcto.',
            ], 422);
        }

        $user = User::where('email', $email) -> first();

        if(!$user) {
            $resetCode -> delete();

            return response() -> json([
                'success' => false,
                'message' => 'El código venció o no es válido. Solicita una nuevo.',
            ], 422);
        }

        $user -> password = Hash::make($request -> password);
        $user -> save();

        $resetCode -> delete();

        DB::table('password_reset_tokens')
            -> where('email', $email)
            -> delete();
        
        return response() -> json([
            'success' => true,
            'message' => 'La contraseña fue actuañizada. Ya puedes inciar sesión.'
        ]);
    }

}
