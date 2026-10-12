<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class AuthorController extends Controller
{
    public function get_authors(){
        $params = request()->only('search');
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('SONG_SERVICE_URL') . '/authors', $params);

        return response()->json($response->json(), $response->status());
    }

    public function create_author(Request $request){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->asJson()->post(env('SONG_SERVICE_URL') . '/authors/', [
            'name' => $request->name,
            'client_id' => $request->input('client_id')
        ]);

        return response()->json($response->json(), $response->status());
    }
}
