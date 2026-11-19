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
}
