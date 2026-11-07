<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class SongController extends Controller
{
    public function get_songs(Request $request)
    {
        $params = [];
        if ($request -> has('search')){
            $params['search'] = $request -> search;
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('SONG_SERVICE_URL') . '/songs', $params);

        if(!$response -> successful()){
            return [
                'status' => $response -> status(),
                'body' => $response -> body(),
            ];
        }

        $songs = json_decode($response -> body(), true);
        if(!is_array($songs)){
            return [
                'status' => $response -> status(),
                'body' => $response -> body()
            ];
        }

        $blockedUserIds = DB::table('user_blocks')
            -> where('blocker_id', auth() -> id())
            -> pluck('blocked_user_id')
            -> map(fn ($id) => (int) $id)
            -> all();

            $visibleSongs = array_values(array_filter(
                $songs,
                fn ($song) => !in_array(
                    (int) ($song['id_user'] ?? 0),
                    $blockedUserIds,
                    true
                )
            ));

            return [
                'status' => $response -> status(),
                'body' => json_encode($visibleSongs)
            ];
    }

    public function get_song($id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('SONG_SERVICE_URL') . "/songs/$id");

        if(!$response -> successful()){
            return[
                'status' => $response -> status(),
                'body' => $response -> body(),
            ];
        }

        $song = json_decode($response -> body(), true);
        $isBlocked = is_array($song) && DB::table('user_blocks')
            -> where('blocker_id', auth() -> id())
            -> where('blocked_user_id', $song['id_user'] ?? 0)
            -> exists();
        
        if($isBlocked){
            return [
                'status' => 404,
                'body' => json_encode([
                    'success' => false,
                    'message' => 'Esta cancion no está disponible.',
                ]),
            ];
        }

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function create_song(Request $request){

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->asJson()->post(env('SONG_SERVICE_URL'). '/songs',[
            'name' => $request -> name,
            'lyric' => $request -> lyric,
            'sections' => $request -> input('sections', []),
            'tone' => $request -> tone,
            'author_ids' => $request -> author_ids,
            'user_id' => auth()->id(),
            'client_id' => $request->input('client_id')
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function update_song(Request $request, $id){

        $payload = [
            'name' => $request -> name,
            'lyric' => $request -> lyric,
            'tone' => $request -> tone,
            'author_ids' => $request -> author_ids,
            'user_id' => auth()->id()
        ];

        if($request->has('sections')){
            $payload['sections'] = $request->input('sections');
        }
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->asJson()->put(
            env('SONG_SERVICE_URL') . "/songs/$id",
            $payload
        );

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function delete_song($id){

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->delete(env('SONG_SERVICE_URL') . "/songs/$id?user_id=" . auth()->id());
        
        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }
}
