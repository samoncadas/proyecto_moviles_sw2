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

    private function collectionContents(array $collections): array
    {
        $ids = [];
        foreach ($collections as $collection) {
            foreach ($collection['songs'] ?? [] as $entry) {
                $ids[$entry['id_song']] = (int) $entry['id_song'];
            }
        }
        $titles = [];
        if ($ids) {
            $titles = Http::timeout(5)->withHeaders(['Authorization' => env('SERVICE_TOKEN')])
                ->post(rtrim(env('SONG_SERVICE_URL'), '/') . '/songs/internal/moderation/titles', ['ids' => array_values($ids)])
                ->throw()->json('titles');
        }
        return array_map(function ($collection) use ($titles) {
            $entries = $collection['songs'] ?? [];
            usort($entries, fn ($a, $b) => ($a['order'] ?? 0) <=> ($b['order'] ?? 0));
            $songs = array_map(fn ($entry) => ['id' => $entry['id_song'],
                'name' => $titles[$entry['id_song']] ?? 'Canción #' . $entry['id_song']], $entries);
            return ['type' => 'collection', 'id' => (string) $collection['_id'],
                'name' => $collection['name'], 'group_id' => $collection['id_group'] ?? null, 'songs' => $songs];
        }, $collections);
    }

    public function containsSong(?array $item, int $songId): bool
    {
        if (!$item) return false;
        if (($item['type'] ?? null) === 'song' && (int) $item['id'] === $songId) return true;
        foreach ($item['songs'] ?? [] as $song) {
            if ((int) $song['id'] === $songId) return true;
        }
        foreach ($item['collections'] ?? [] as $collection) {
            if ($this->containsSong($collection, $songId)) return true;
        }
        return $this->containsSong($item['source'] ?? null, $songId);
    }

    public function capture(string $type, string $id, ?int $viewer, ?array $source = null, bool $review = false): ?array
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
                if (!$review && !$viewer) return null;
                $group = $review ? $this->fetch('GROUP', "/internal/moderation/$id/") :
                    $this->fetch('GROUP', "/$id/", ['user_id' => $viewer]);
                if (empty($group['group'])) return null;
                $rows = $this->fetch('COLLECTION', "/internal/moderation/group/$id");
                if (!isset($rows['collections'])) return null;
                $item = ['name' => $group['group']['name'], 'collections' => $this->collectionContents($rows['collections'])];
                break;
            case 'collection':
                if (!$review && !$viewer) return null;
                $result = $review ? $this->fetch('COLLECTION', "/internal/moderation/$id") :
                    $this->fetch('COLLECTION', "/$id", ['user_id' => $viewer]);
                $collection = $result['collection'] ?? null;
                if (!$collection) return null;
                $groupId = $collection['id_group'] ?? null;
                if (!$review && $groupId && !$this->fetch('GROUP', "/$groupId/", ['user_id' => $viewer])) return null;
                $item = $this->collectionContents([$collection])[0];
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
                $collection = $this->capture('collection', $sid, $viewer, null, $review);
                if ((string) ($collection['group_id'] ?? '') === $id) $context = $collection;
            }
            if ($context) $item['source'] = $context;
        }
        return $item;
    }
}
