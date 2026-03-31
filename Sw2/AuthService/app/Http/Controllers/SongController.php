<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SongController extends Controller
{
    public function get_songs(){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('SONG_SERVICE_URL') . '/songs');
        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function get_song($id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('SONG_SERVICE_URL') . "/songs/$id");

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function create_song(Request $request){

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> post(env('SONG_SERVICE_URL'). '/songs',[
            'name' => $request -> name,
            'lyric' => $request -> lyric,
            'tone' => $request -> tone,
            'author_ids' => $request -> author_ids,
            'user_id' => auth()->id()
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function update_song(Request $request, $id){

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> put(env('SONG_SERVICE_URL') . "/songs/$id",[
            'name' => $request -> name,
            'lyric' => $request -> lyric,
            'tone' => $request -> tone,
            'author_ids' => $request -> author_ids,
            'user_id' => auth()->id()
        ]);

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
