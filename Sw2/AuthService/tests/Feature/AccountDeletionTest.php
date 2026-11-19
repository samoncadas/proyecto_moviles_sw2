<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AccountDeletionTest extends TestCase
{
    use RefreshDatabase;

    public static function interruptedSteps(): array
    {
        return [
            ['groups', true], ['cleanup', true], ['group_collections', true],
            ['personal_collections', true], ['songs', true], ['songs', false], ['account', true],
        ];
    }

    #[DataProvider('interruptedSteps')]
    public function test_pending_deletion_resumes_after_interruption(string $failedStep, bool $transfer): void
    {
        $role = DB::table('roles')->insertGetId(['name' => 'user']);
        $user = User::factory()->create(['role_id' => $role, 'terms_accepted_at' => now()]);
        $recipient = $transfer ? User::factory()->create(['role_id' => $role]) : null;
        if ($failedStep === 'account') {
            $failOnce = true;
            User::deleting(function () use (&$failOnce) {
                if ($failOnce) {
                    $failOnce = false;
                    throw new \RuntimeException('Fallo local simulado');
                }
            });
        }
        $calls = [];
        Http::fake(function (Request $request) use (&$calls, $failedStep, $recipient) {
            $path = parse_url($request->url(), PHP_URL_PATH);
            $step = match (true) {
                str_contains($path, '/deletions/') => 'groups',
                str_contains($path, '/delete-user-content/') => 'cleanup',
                str_contains($path, '/anonymize-group-creators/') => 'group_collections',
                str_contains($path, '/internal/personal/') => 'personal_collections',
                str_contains($path, '/songs/users/') => 'songs',
                default => throw new \UnexpectedValueException($path),
            };
            $calls[$step] = ($calls[$step] ?? 0) + 1;
            if ($step === $failedStep && $calls[$step] === 1) {
                return Http::response([], 503);
            }
            if ($step === 'groups') {
                return Http::response(['operation_id' => basename($path), 'deleted_group_ids' => [17]]);
            }
            if ($step === 'cleanup') {
                $this->assertSame([17], $request['group_ids']);
                $this->assertSame($recipient === null, $request['delete_personal']);
            }
            if ($step === 'personal_collections') {
                $this->assertSame('DELETE', $request->method());
            }
            if ($step === 'songs') {
                $this->assertStringEndsWith($recipient ? '/anonymize' : '/delete', $path);
            }
            return Http::response(['success' => true]);
        });

        $this->actingAs($user, 'api')->deleteJson('/api/account')
            ->assertAccepted()->assertJsonPath('pending', true);
        $this->assertDatabaseHas('account_deletions', ['user_id' => $user->id, 'step' => $failedStep]);
        $this->postJson('/api/createSong', [])->assertConflict();
        if ($recipient) {
            $this->actingAs($recipient, 'api')->deleteJson('/api/account')->assertConflict();
        }
        $this->artisan('accounts:resume-deletions')->assertSuccessful();
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseCount('account_deletions', 0);
        $this->assertCount($transfer ? 5 : 3, $calls);
        foreach ($calls as $step => $count) {
            $this->assertSame($step === $failedStep ? 2 : 1, $count, $step);
        }
    }
}
