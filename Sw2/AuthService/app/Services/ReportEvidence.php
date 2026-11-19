<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class ReportEvidence
{
    private function fetch(string $service, string $path, array $query = []): ?array
    {
        $response = Http::timeout(5)->withHeaders(['Authorization' => env('SERVICE_TOKEN')])
            ->get(rtrim(env($service . '_SERVICE_URL'), '/') . $path, $query);
        if (in_array($response->status(), [403, 404, 410], true)) {
            return null;
        }
        return $response->throw()->json();
    }

    private function account($id): ?array
    {
        $user = DB::table('users')->where('id', $id)->first(['id', 'name']);
        return $user ? ['type' => 'user', 'id' => $user->id, 'name' => $user->name] : null;
    }

    public function capture(string $type, string $id, ?int $viewer, ?array $source = null): ?array
    {
        if ($type === 'collection' ? !preg_match('/^[a-f0-9]{24}$/i', $id) : !ctype_digit($id)) {
            return null;
        }
        switch ($type) {
            case 'song':
                $song = $this->fetch('SONG', "/songs/$id");
                if (!$song) return null;
                $item = ['name' => $song['name'], 'lyric' => $song['lyric'],
                    'sections' => array_map(fn ($s) => ['title' => $s['title'] ?? $s['type'] ?? '', 'lyric' => $s['lyric'] ?? ''], $song['sections'] ?? []),
                    'publisher' => $this->account($song['id_user'])];
                break;
            case 'group':
                if (!$viewer) return null;
                $group = $this->fetch('GROUP', "/$id/", ['user_id' => $viewer])['group'] ?? null;
                if (!$group) return null;
                $item = ['name' => $group['name']];
                break;
            case 'collection':
                if (!$viewer) return null;
                $collection = $this->fetch('COLLECTION', "/$id", ['user_id' => $viewer])['collection'] ?? null;
                if (!$collection) return null;
                $groupId = $collection['id_group'] ?? null;
                if ($groupId && !$this->capture('group', (string) $groupId, $viewer)) return null;
                $ids = array_column($collection['songs'] ?? [], 'id_song');
                $songs = [];
                if ($ids) {
                    $response = Http::timeout(5)->withHeaders(['Authorization' => env('SERVICE_TOKEN')])
                        ->post(rtrim(env('SONG_SERVICE_URL'), '/') . '/songs/internal/moderation/titles', ['ids' => $ids]);
                    $titles = $response->throw()->json('titles');
                    foreach ($ids as $songId) {
                        $songs[] = ['id' => $songId, 'name' => $titles[$songId] ?? "Canción #$songId"];
                    }
                }
                $item = ['name' => $collection['name'], 'group_id' => $groupId, 'songs' => $songs];
                break;
            case 'user':
                $item = $this->account($id);
                if (!$item) return null;
                break;
            default:
                return null;
        }
        $item += ['type' => $type, 'id' => $id];
        if ($source) {
            $sid = (string) $source['id'];
            $context = null;
            if ($type === 'user' && $source['type'] === 'invitation' && $viewer) {
                $rows = $this->fetch('GROUP', '/invitations/', ['user_id' => $viewer])['invitations'] ?? [];
                foreach ($rows as $row) {
                    if ((string) $row['id'] === $sid && (string) $row['sender'] === $id) {
                        $context = ['type' => 'invitation', 'id' => $sid, 'name' => $row['group'],
                            'role' => $row['permission'], 'sender' => $item['name']];
                        break;
                    }
                }
            } elseif ($type === 'user' && $source['type'] === 'group' && $viewer && ctype_digit($sid)) {
                $group = $this->fetch('GROUP', "/$sid/", ['user_id' => $viewer])['group'] ?? null;
                if ($group && in_array((int) $id, array_column($group['members'], 'id_user'), true)) {
                    $context = ['type' => 'group', 'id' => $sid, 'name' => $group['name']];
                }
            } elseif ($source['type'] === 'song' && ($type === 'user' || ($type === 'collection' &&
                in_array($sid, array_map('strval', array_column($item['songs'], 'id')), true)))) {
                $song = $this->capture('song', $sid, $viewer);
                if ($type === 'collection' || (string) ($song['publisher']['id'] ?? '') === $id) $context = $song;
            } elseif ($type === 'group' && $source['type'] === 'collection') {
                $collection = $this->capture('collection', $sid, $viewer);
                if ((string) ($collection['group_id'] ?? '') === $id) $context = $collection;
            }
            if ($context) $item['source'] = $context;
        }
        return $item;
    }
}
