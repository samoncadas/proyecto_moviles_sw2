<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SongController extends Controller
{
    public function get_songs(){
        $response = Http::get(env('SONG_SERVICE_URL') . '/songs');
        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function get_song($id){
        $response = Http::get(env('SONG_SERVICE_URL') . "/songs/$id");

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function create_song(Request $request){
        $token = $request -> bearerToken();

        $response = Http::withToken($token) -> post(env('SONG_SERVICE_URL'). '/songs',[
            'name' => $request -> name,
            'lyric' => $request -> lyric,
            'tone' => $request -> tone,
            'authors_ids' => $request -> authors_ids
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function update_song(Request $request, $id){
        $token = $request -> bearerToken();

        $response = Http::withToken($token) -> put(env('SONG_SERVICE_URL') . "/songs/$id",[
            'name' => $request -> name,
            'lyric' => $request -> lyric,
            'tone' => $request -> tone,
            'authors_ids' => $request -> authors_ids
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function delete_song($id){
        $token = $request -> bearerToken();

        $response = Http::delete(env('SONG_SERVICE_URL') . "/songs/$id");
        
        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }
}
