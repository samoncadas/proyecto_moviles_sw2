<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class TransposeController extends Controller
{
    public function transpose(Request $request){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> post(env('TRANSPOSE_SERVICE_URL') . '/transpose', [
            'id_song' => $request -> id_song,
            'lyric' => $request -> lyric,
            'tone_origin' => $request -> tone_origin,
            'tone_destiny' => $request -> tone_destiny,
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body(),
            'user_id' => auth() -> id()
            ];
    }

    public function history(){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> get(env('TRANSPOSE_SERVICE_URL') . '/history');

        return[
            'status' => $response -> status(),
            'body' => $response -> body(),
            'user_id' => auth() -> id()
        ];
    }

    public function notes(){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> get(env('TRANSPOSE_SERVICE_URL') . '/notes', [
            'user_id' => auth() -> id()
        ]);

        return [
            'status' => $response -> status(),
            'body' => $response -> body(),
            'user_id' => auth() -> id()
        ];
    }
}
