<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use UnexpectedValueException;

class AccountDeletion
{
    public function start(int $userId): ?int
    {
        return DB::transaction(function () use ($userId) {
            User::query()->lockForUpdate()->findOrFail($userId);
            $deletions = DB::table('account_deletions');
            $existing = (clone $deletions)->where('user_id', $userId)->first();
            if ($existing) {
                return $existing->recipient_id;
            }
            if ((clone $deletions)->where('recipient_id', $userId)->exists()) {
                abort(409, 'Hay una transferencia a tu cuenta en curso. Vuelve a intentarlo en un momento.');
            }

            $recipient = User::query()->join('roles', 'users.role_id', '=', 'roles.id')
                ->where('users.id', '!=', $userId)
                ->whereNotIn('users.id', (clone $deletions)->select('user_id'))
                ->orderByRaw("CASE roles.name WHEN 'admin' THEN 0 WHEN 'user' THEN 1 ELSE 2 END")
                ->orderBy('users.created_at')->orderBy('users.id')
                ->lockForUpdate()->value('users.id');

            $deletions->insert([
                'user_id' => $userId, 'recipient_id' => $recipient,
                'operation_id' => (string) Str::uuid(), 'step' => 'groups',
            ]);
            return $recipient;
        }, 3);
    }

    public function resume(int $userId): void
    {
        // Commit each acknowledgment separately. A lost response can repeat only
        // the current step, using the same operation ID and recipient.
        do {
            $more = DB::transaction(function () use ($userId) {
                $query = DB::table('account_deletions')->where('user_id', $userId);
                $plan = $query->lockForUpdate()->first();
                if (!$plan) {
                    return false;
                }

                $http = Http::timeout(15)->withHeaders(['Authorization' => env('SERVICE_TOKEN')])->asJson();
                $collections = rtrim(env('COLLECTION_SERVICE_URL'), '/');
                $songs = rtrim(env('SONG_SERVICE_URL'), '/') . "/songs/users/$userId";
                $recipient = $plan->recipient_id;

                switch ($plan->step) {
                    case 'groups':
                        $url = rtrim(env('GROUP_SERVICE_URL'), '/') . "/users/$userId/deletions/{$plan->operation_id}/";
                        $result = $http->post($url, [
                            'delete_orphaned_groups' => $recipient !== null,
                            'delete_all_owned_groups' => $recipient === null,
                        ])->throw()->json();
                        if (($result['operation_id'] ?? null) !== $plan->operation_id ||
                            !is_array($result['deleted_group_ids'] ?? null)) {
                            throw new UnexpectedValueException('El servicio de grupos no confirmó la operación.');
                        }
                        $query->update(['step' => 'cleanup', 'deleted_group_ids' => json_encode($result['deleted_group_ids'], JSON_THROW_ON_ERROR)]);
                        break;
                    case 'cleanup':
                        $http->delete("$collections/internal/delete-user-content/$userId", [
                            'group_ids' => json_decode($plan->deleted_group_ids, true, 512, JSON_THROW_ON_ERROR),
                            'delete_personal' => $recipient === null,
                        ])->throw();
                        $query->update(['step' => $recipient === null ? 'songs' : 'group_collections']);
                        break;
                    case 'group_collections':
                        $http->post("$collections/internal/anonymize-group-creators/$userId")->throw();
                        $query->update(['step' => 'personal_collections']);
                        break;
                    case 'personal_collections':
                        $http->post("$collections/internal/transfer-personal/$userId", ['to_user_id' => $recipient])->throw();
                        $query->update(['step' => 'songs']);
                        break;
                    case 'songs':
                        if ($recipient === null) {
                            $http->delete("$songs/delete")->throw();
                        } else {
                            $http->post("$songs/transfer", ['to_user_id' => $recipient])->throw();
                        }
                        $query->update(['step' => 'account']);
                        break;
                    case 'account':
                        $user = User::findOrFail($userId);
                        DB::table('password_reset_tokens')->where('email', $user->email)->delete();
                        DB::table('password_reset_codes')->where('email', $user->email)->delete();
                        DB::table('content_reports')->where('target_type', 'user')
                            ->where('target_id', (string) $userId)->update(['target_id' => 'deleted']);
                        $user->delete();
                        return false;
                    default:
                        throw new UnexpectedValueException('Etapa de eliminación desconocida.');
                }
                return true;
            }, 3);
        } while ($more);
    }
}
