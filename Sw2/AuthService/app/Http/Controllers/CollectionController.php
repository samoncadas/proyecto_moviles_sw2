<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class CollectionController extends Controller
{
    public function get_collections(){
        $response = Https::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('COLLECTION_SERVICE_URL'),[
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response-> status(),
            'body' => $response -> body()
        ];
    }

    public function get_collection($id){
        $repsonse = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])->get(env('COLLECTION_SERVICE_URL') . "/$id",[
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function create_collection(Request $request){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> post(env('COLLECTION_SERVICE_URL'), [
            'name' => $request -> name,
            'id_group' => $request -> id_group,
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $reponse -> body()
        ];
    }

    public function update_collection(Request $request, $id){
        $response = Https::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])->put(env('COLLECCTION_SERVICE_URL') . "/$id",[
            'name' => $request -> name,
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function delete_collection($id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])-> delete(env('COLLECTION_SERVICE_URL') . "/$id", [
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $repsonse -> body()
        ];
    }

    public function add_song(Request $request, $id){
        $response =Https::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])-> post(env('COLLECTION_SERVICE_URL') . "/$id/songs", [
            'id_song' => $request -> id_song,
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $repsonse -> body()
        ];
    }

    public function remove_song($id, $songId){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])->delete(env('COLLECTION_SERVICE_URL') . "/$id/songs/$songId", [
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $repsonse -> body()
        ];
    }

    public function reorder(Request $request, $id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])->put(env('COLLECTION_SERVICE_URL') . "/$id/songs/reorder", [
            'songs' => $requst -> songs,
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $repsonse -> body()
        ];
    }
}
