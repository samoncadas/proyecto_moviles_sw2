<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CollectionPermissionsTest extends TestCase
{
    use RefreshDatabase;

    public static function roles(): array
    {
        return [['reader', false], ['editor', true], ['admin', true], [null, false]];
    }

    #[DataProvider('roles')]
    public function test_gateway_enforces_group_roles(?string $permission, bool $canEdit): void
    {
        $role = DB::table('roles')->insertGetId(['name' => 'user']);
        $user = User::factory()->create(['role_id' => $role, 'terms_accepted_at' => now()]);
        $this->actingAs($user, 'api');
        $writes = 0;
        Http::fake(function (Request $request) use ($user, $permission, &$writes) {
            if (str_contains($request->url(), 'groups.test')) {
                return $permission === null ? Http::response([], 403) : Http::response([
                    'group' => ['members' => [['id_user' => $user->id, 'permission' => $permission]]],
                ]);
            }
            if ($request->method() === 'GET') {
                return Http::response(['collection' => ['id_group' => 7, 'id_user' => $user->id]]);
            }
            $writes++;
            return Http::response(['success' => true]);
        });

        $read = $this->getJson('/api/collection/abc');
        $read->assertStatus($permission ? 200 : 403);
        if ($permission) {
            $this->assertSame($permission, json_decode($read->json('body'), true)['collection']['group_permission']);
        }
        foreach ([
            ['POST', '/api/createCollection', ['id_group' => 7]],
            ['PUT', '/api/updateCollection/abc', ['id_group' => null]],
            ['POST', '/api/collection/abc/addSong', ['id_song' => 9]],
            ['DELETE', '/api/collection/abc/removeSong/9', []],
            ['PUT', '/api/collection/abc/reorder', ['songs' => []]],
        ] as [$method, $url, $data]) {
            $this->json($method, $url, $data)->assertStatus($canEdit ? 200 : 403);
        }
        $this->deleteJson('/api/deleteCollection/abc')->assertStatus($permission === 'admin' ? 200 : 403);
        $this->assertSame(($canEdit ? 5 : 0) + ($permission === 'admin' ? 1 : 0), $writes);
    }
}
