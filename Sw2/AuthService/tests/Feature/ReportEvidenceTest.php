<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ReportEvidenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_preserves_original_text_and_restricts_access(): void
    {
        $userRole = DB::table('roles')->insertGetId(['name' => 'user']);
        $adminRole = DB::table('roles')->insertGetId(['name' => 'admin']);
        $viewer = User::factory()->create(['role_id' => $userRole, 'terms_accepted_at' => now()]);
        $publisher = User::factory()->create(['role_id' => $userRole]);
        $admin = User::factory()->create(['role_id' => $adminRole, 'terms_accepted_at' => now()]);
        $song = ['id' => 14, 'name' => 'Ensayo', 'id_user' => $publisher->id, 'lyric' => 'Original'];
        Http::fake(['songs.test/*' => Http::sequence()->push($song)->push(array_merge($song, ['lyric' => 'Editada']))]);

        $id = $this->actingAs($viewer, 'api')->postJson('/api/reports', [
            'target_type' => 'user', 'target_id' => (string) $publisher->id, 'reason' => 'other',
            'details' => 'Primer verso', 'source' => ['type' => 'song', 'id' => '14'],
        ])->assertCreated()->json('report_id');
        $path = "/api/moderation/reports/$id";
        $this->getJson($path)->assertForbidden();
        $this->actingAs($admin, 'api')->getJson($path)->assertOk()
            ->assertJsonPath('snapshot.source.lyric', 'Original')
            ->assertJsonPath('current.source.lyric', 'Editada')
            ->assertJsonMissingPath('snapshot.email');
    }

    public function test_cannot_attach_another_users_song_as_evidence(): void
    {
        $role = DB::table('roles')->insertGetId(['name' => 'user']);
        $viewer = User::factory()->create(['role_id' => $role, 'terms_accepted_at' => now()]);
        $target = User::factory()->create(['role_id' => $role]);
        Http::fake(['songs.test/*' => Http::response([
            'name' => 'Otra canción', 'lyric' => 'Texto', 'id_user' => $viewer->id,
        ])]);

        $this->actingAs($viewer, 'api')->postJson('/api/reports', [
            'target_type' => 'user', 'target_id' => (string) $target->id, 'reason' => 'other',
            'source' => ['type' => 'song', 'id' => '14'],
        ])->assertUnprocessable();
        $this->assertDatabaseCount('content_reports', 0);
    }

    public function test_admin_can_inspect_a_legacy_group_report_down_to_its_song(): void
    {
        $role = DB::table('roles')->insertGetId(['name' => 'admin']);
        $admin = User::factory()->create(['role_id' => $role, 'terms_accepted_at' => now()]);
        $report = DB::table('content_reports')->insertGetId([
            'target_type' => 'group', 'target_id' => '8', 'reason' => 'other', 'status' => 'pending',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            'groups.test/api/groups/internal/moderation/8/' => Http::response(['group' => ['name' => 'Ensayo']]),
            'collections.test/api/collections/internal/moderation/group/8' => Http::response(['collections' => [[
                '_id' => 'aaaaaaaaaaaaaaaaaaaaaaaa', 'id_group' => 8, 'name' => 'Repertorio',
                'songs' => [['id_song' => 14, 'order' => 0]],
            ]]]),
            'songs.test/api/songs/internal/moderation/titles' => Http::response(['titles' => [14 => 'Primera']]),
            'songs.test/api/songs/14' => Http::response(['name' => 'Primera', 'id_user' => 0, 'lyric' => 'Letra completa']),
        ]);
        $path = "/api/moderation/reports/$report";
        $this->actingAs($admin, 'api')->getJson($path)->assertOk()
            ->assertJsonPath('current.collections.0.name', 'Repertorio')
            ->assertJsonPath('current.collections.0.songs.0.name', 'Primera');
        $this->getJson("$path/songs/14")->assertOk()->assertJsonPath('lyric', 'Letra completa');
        $this->getJson("$path/songs/15")->assertNotFound();
    }
}
