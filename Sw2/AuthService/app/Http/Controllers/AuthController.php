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

        $user = User::create([
            'name' => $request -> name,
            'email' => $request -> email,
            'password' => Hash::make($request -> password),
            'role_id' => $userRole -> id,
            'terms_accepted_at' => now(),
        ]);

        $token = JWTAuth::fromUser($user);

        return response()->json([
            'success' => true,
            'message' => 'Usuario registrado correctamente',
            'token' => $token,
            'user' => [
                'id'   => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $userRole->name,
                'terms_accepted_at' => $user -> terms_accepted_at,
            ]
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
            'email' => 'required|email|exists:users,email',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors'  => $validator->errors()
            ], 422);
        }

        $status = Password::sendResetLink($request->only('email'));

        if ($status === Password::RESET_LINK_SENT) {
            return response()->json([
                'success' => true,
                'message' => 'Correo de recuperación enviado'
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'No se pudo enviar el correo'
        ], 500);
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

}
