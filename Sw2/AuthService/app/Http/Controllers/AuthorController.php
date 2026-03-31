<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class AuthorController extends Controller
{
    public function get_authors(){
        $response = Http::get(env('SONG_SERVICE_URL') . "/authors");

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

        public function create_author(Request $request){
            $token = $request -> bearerToken();

            $response = Http::withToken($token) -> post(env('SONG_SERVICE_URL') . '/authors',[
                'name' => $request -> name
            ]);

            return [
                'status' => $response->status(),
                'body' => $response->body(),
            ];
        }
}
