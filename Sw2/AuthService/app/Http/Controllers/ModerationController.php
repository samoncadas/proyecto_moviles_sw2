<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Services\ReportEvidence;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Http;

class ModerationController extends Controller
{
    public function storeReport(Request $request, ReportEvidence $evidence)
    {
        $data = $request->validate([
            'target_type' => [
                'required',
                Rule::in(['song', 'collection', 'group', 'user']),
            ],
            'target_id' => 'required|string|max:100',
            'reason' => [
                'required',
                Rule::in([
                    'copyright',
                    'harassment',
                    'hate',
                    'personal_data',
                    'sexual_content',
                    'illegal',
                    'spam',
                    'other',
                ]),
            ],
            'details' => 'nullable|string|max:1000',
            'source' => 'nullable|array:type,id',
            'source.type' => 'required_with:source|in:song,collection,group,invitation',
            'source.id' => 'required_with:source|string|max:100',
        ]);

        if ($data['target_type'] === 'user') {
            if (!ctype_digit($data['target_id'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'El usuario denunciado no es válido.',
                ], 422);
            }

            $reportedUserId = (int) $data['target_id'];

            if ($reportedUserId === (int) $request->user()->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'No puedes denunciar tu propia cuenta.',
                ], 422);
            }

            if (!DB::table('users')->where('id', $reportedUserId)->exists()) {
                return response()->json([
                    'success' => false,
                    'message' => 'El usuario denunciado no existe.',
                ], 404);
            }

            $data['reported_user_id'] = $reportedUserId;
        }

        try {
            $snapshot = $evidence->capture($data['target_type'], $data['target_id'], $request->user()->id, $data['source'] ?? null);
        } catch (\Illuminate\Http\Client\HttpClientException $error) {
            report($error);
            return response()->json(['message' => 'No se pudo consultar el contenido. Vuelve a intentar el envío.'], 503);
        }
        if (!$snapshot || (isset($data['source']) && !isset($snapshot['source']))) {
            return response()->json(['message' => 'El contenido ya no está disponible para esta denuncia.'], 422);
        }
        $now = now();

        $reportId = DB::table('content_reports')->insertGetId([
            'reporter_id' => $request->user()->id,
            'evidence' => json_encode($snapshot, JSON_THROW_ON_ERROR),
            'target_type' => $data['target_type'],
            'target_id' => $data['target_id'],
            'reported_user_id' => $data['reported_user_id'] ?? null,
            'reason' => $data['reason'],
            'details' => $data['details'] ?? null,
            'status' => 'pending',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'success' => true,
            'report_id' => $reportId,
            'message' => 'Recibimos tu denuncia para revisión.',
        ], 201);
    }

    public function blockUser(Request $request, int $userId)
    {
        if ($userId === (int) $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'No puedes bloquear tu propia cuenta.',
            ], 422);
        }

        if (!DB::table('users')->where('id', $userId)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'El usuario no existe.',
            ], 404);
        }

        $now = now();

        DB::table('user_blocks')->insertOrIgnore([
            'blocker_id' => $request->user()->id,
            'blocked_user_id' => $userId,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Usuario bloqueado.',
        ]);
    }

    public function unblockUser(Request $request, int $userId)
    {
        DB::table('user_blocks')
            ->where('blocker_id', $request->user()->id)
            ->where('blocked_user_id', $userId)
            ->delete();

        return response()->json([
            'success' => true,
            'message' => 'Usuario desbloqueado.',
        ]);
    }

    public function blockedUsers(Request $request)
    {
        $users = DB::table('user_blocks')
            -> join('users', 'user_blocks.blocked_user_id', '=', 'users.id')
            -> where('user_blocks.blocker_id', $request -> user() -> id)
            -> select('users.id', 'users.name')
            -> orderBy('users.name')
            -> get();

        return response() -> json([
            'success' => true,
            'users' => $users,
        ]);
    }

    public function reports()
    {
        return response()->json([
            'success' => true,
            'reports' => DB::table('content_reports')
                ->select(['id', 'target_type', 'target_id', 'reason', 'details', 'status', 'created_at'])
                ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
                ->orderByDesc('created_at')
                ->paginate(25),
        ]);
    }

    public function reportDetail(int $reportId, ReportEvidence $evidence)
    {
        $report = DB::table('content_reports')->find($reportId);
        abort_unless($report, 404);
        $snapshot = $report->evidence ? json_decode($report->evidence, true, 512, JSON_THROW_ON_ERROR) : null;
        $source = $snapshot['source'] ?? null;
        try {
            $current = $evidence->capture($report->target_type, $report->target_id, $report->reporter_id, $source, true);
            $availability = $current ? 'available' : 'unavailable';
        } catch (\Illuminate\Http\Client\HttpClientException $error) {
            report($error);
            $current = null;
            $availability = 'error';
        }
        $changed = $snapshot !== null && $current !== null && $snapshot != $current;
        return response()->json(compact('snapshot', 'current', 'availability', 'changed'))
            ->header('Cache-Control', 'private, no-store');
    }

    public function reportSong(int $reportId, int $songId, ReportEvidence $evidence)
    {
        $report = DB::table('content_reports')->find($reportId);
        abort_unless($report, 404);
        $snapshot = $report->evidence ? json_decode($report->evidence, true, 512, JSON_THROW_ON_ERROR) : null;
        try {
            if (!$evidence->containsSong($snapshot, $songId)) {
                $current = $evidence->capture($report->target_type, $report->target_id,
                    $report->reporter_id, $snapshot['source'] ?? null, true);
                abort_unless($evidence->containsSong($current, $songId), 404);
            }
            $song = $evidence->capture('song', (string) $songId, null);
            abort_unless($song, 404);
            return response()->json($song)->header('Cache-Control', 'private, no-store');
        } catch (\Illuminate\Http\Client\HttpClientException $error) {
            report($error);
            return response()->json(['message' => 'No se pudo consultar la canción.'], 503);
        }
    }

    public function removeReportedContent(Request $request, int $reportId)
    {
        $report = DB::table('content_reports')
            ->where('id', $reportId)
            ->first();

        if (!$report) {
            return response()->json([
                'success' => false,
                'message' => 'No se encontró la denuncia.',
            ], 404);
        }

        if (!in_array($report->status, ['pending', 'reviewed'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Esta denuncia ya fue resuelta.',
            ], 409);
        }

                if (
            in_array($report->target_type, ['song', 'group'], true) &&
            !ctype_digit($report->target_id)
        ) {
            return response()->json([
                'success' => false,
                'message' => 'El identificador del contenido no es válido.',
            ], 422);
        }

        if (
            $report->target_type === 'collection' &&
            !preg_match('/^[a-f0-9]{24}$/i', $report->target_id)
        ) {
            return response()->json([
                'success' => false,
                'message' => 'El identificador de la colección no es válido.',
            ], 422);
        }

        $headers = [
            'Authorization' => env('SERVICE_TOKEN'),
        ];

        if ($report->target_type === 'song') {
            $url = rtrim(env('SONG_SERVICE_URL'), '/') .
                '/songs/internal/moderation/' . $report->target_id;

            $contentResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->delete($url);
        } elseif ($report->target_type === 'collection') {
            $url = rtrim(env('COLLECTION_SERVICE_URL'), '/') .
                '/internal/moderation/' . $report->target_id;

            $contentResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->delete($url);
        } elseif ($report->target_type === 'group') {
            $groupUrl = rtrim(env('GROUP_SERVICE_URL'), '/') .
                '/internal/moderation/' . $report->target_id . '/';

            $groupResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->delete($groupUrl);

            if (!$groupResponse->successful()) {
                return response()->json([
                    'success' => false,
                    'message' => 'No se pudo retirar el grupo.',
                ], 503);
            }

            $collectionsUrl = rtrim(env('COLLECTION_SERVICE_URL'), '/') .
                '/internal/moderation/group/' . $report->target_id;

            $contentResponse = Http::timeout(15)
                ->withHeaders($headers)
                ->delete($collectionsUrl);
        } else {
            return response()->json([
                'success' => false,
                'message' => 'Este tipo de contenido no se puede retirar desde la cola.',
            ], 422);
        }

        if (!$contentResponse->successful()) {
            return response()->json([
                'success' => false,
                'message' => 'No se pudo retirar el contenido. Verifica que aún exista.',
            ], 503);
        }

        DB::table('content_reports')
            ->where('id', $reportId)
            ->update([
                'status' => 'actioned',
                'admin_note' => 'Contenido retirado por moderación.',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'updated_at' => now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'Contenido retirado y denuncia marcada como atendida.',
        ]);
    }

    public function updateReport(Request $request, int $reportId)
    {
        $data = $request->validate([
            'status' => [
                'required',
                Rule::in(['reviewed', 'actioned', 'dismissed']),
            ],
            'admin_note' => 'nullable|string|max:2000',
        ]);

        $updated = DB::table('content_reports')
            ->where('id', $reportId)
            ->update([
                'status' => $data['status'],
                'admin_note' => $data['admin_note'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'updated_at' => now(),
            ]);

        if (!$updated) {
            return response()->json([
                'success' => false,
                'message' => 'No se encontró la denuncia.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'La denuncia fue actualizada.',
        ]);
    }
}