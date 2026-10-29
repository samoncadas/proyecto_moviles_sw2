<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class CollectionController extends Controller
{
    public function get_collections(){
        $response = Http::withHeaders([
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
        $response = Http::withHeaders([
            'Aithorization' => env('SERVICE_TOKEN'), 
        ]) -> get(env('COLLECTION_SERVICE_URL') . "/$id", [
            'user_id' => auth() -> id(),
        ]);

        if (!$response -> successful()){
            return [
                'status' => $response -> status(),
                'body' => $response -> body()
            ];
        }

        $data = json_decode($response -> body(), true);
        $groupId = $data['collection']['id_group'] ?? null;

        if($groupId !== null && !$this -> isGroupMember($groupId)){
            return respnse()->json([
                'success' => false,
                'message' => 'No perteneces a este grupo',
            ], 403);
        }

        return[
            'status' => $response -> status(),
            'body' => $response -> body(),
        ];
    }

    public function create_collection(Request $request){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> post(env('COLLECTION_SERVICE_URL'), [
            'name' => $request -> name,
            'id_group' => $request -> id_group,
            'user_id' => auth() -> id(),
            'client' => $request -> client_id
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    private function isGroupMember($groupId): bool
    {
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('GROUP_SERVICE_URL') . "/$groupId/", [
            'user_id' => auth()->id(),
        ]);

        return $response->successful();
    }

    public function get_group_collections($groupId)
    {
        if (!$this->isGroupMember($groupId)) {
            return response()->json([
                'success' => false,
                'message' => 'No perteneces a este grupo',
            ], 403);
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('COLLECTION_SERVICE_URL') . "/group/$groupId", [
            'user_id' => auth()->id(),
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function update_collection(Request $request, $id){
        $data = ['user_id' => auth()->id()];
        if ($request->has('name')) $data['name'] = $request->name;
        if ($request->exists('id_group')) $data['id_group'] = $request->id_group;

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])->put(env('COLLECTION_SERVICE_URL') . "/$id", $data);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function delete_collection(Request $request, $id){
        $data = ['user_id' => auth()->id()];
        if ($request->group_admin_delete) $data['group_admin_delete'] = true;

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])-> delete(env('COLLECTION_SERVICE_URL') . "/$id", $data);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function add_song(Request $request, $id){
        $response =Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])-> post(env('COLLECTION_SERVICE_URL') . "/$id/songs", [
            'id_song' => $request -> id_song,
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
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
            'body' => $response -> body()
        ];
    }

    public function reorder(Request $request, $id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ])->put(env('COLLECTION_SERVICE_URL') . "/$id/songs/reorder", [
            'songs' => $request -> songs,
            'user_id' => auth() -> id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }
}
