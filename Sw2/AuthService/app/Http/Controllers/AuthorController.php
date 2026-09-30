<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class AuthorController extends Controller
{
    public function get_authors(){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('SONG_SERVICE_URL') . '/authors');
        return[
            'status' => $response-> status(),
            'body' => $response -> body()
        ];
    }

    public function create_author(Request $request){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->post(env('SONG_SERVICE_URL') . '/authors/', [
            'name' => $request->name,
            'client_id' => $request->input('client_id')
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }
}
