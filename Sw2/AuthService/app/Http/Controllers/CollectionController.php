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
            'Authorization' => env('SERVICE_TOKEN'), 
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
            return response()->json([
                'success' => false,
                'message' => 'No perteneces a este grupo',
            ], 403);
        }

        return[
            'status' => $response -> status(),
            'body' => $response -> body(),
        ];
    }

    public function create_collection(Request $request)
    {
        $groupId = $request->input('id_group');

        if ($groupId !== null && !$this->isGroupMember($groupId)) {
            return response()->json([
                'success' => false,
                'message' => 'No perteneces a este grupo',
            ], 403);
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->post(env('COLLECTION_SERVICE_URL'), [
            'name' => $request->input('name'),
            'id_group' => $groupId,
            'user_id' => auth()->id(),
            'client_id' => $request->input('client_id'),
        ]);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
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

    private function isGroupAdmin($groupId): bool{
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('GROUP_SERVICE_URL') . "/$groupId/", [
            'user_id' => auth() -> id(),
        ]);

        if(!$response -> successful()){
            return false;
        }

        $data = $response -> json();
        $members = $data['group']['members'] ?? [];

        foreach($members as $member){
            if(
                (int) ($member['id_user'] ?? 0) === (int) auth() -> id()
                && ($member['permission'] ?? null) === 'admin'
            ) {
                return true;
            }
        }

        return false;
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

    public function update_collection(Request $request, $id)
    {
        $data = ['user_id' => auth()->id()];

        if ($request->has('name')) {
            $data['name'] = $request->input('name');
        }

        if ($request->exists('id_group')) {
            $groupId = $request->input('id_group');

            if ($groupId !== null && !$this->isGroupMember($groupId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'No perteneces a este grupo',
                ], 403);
            }

            $data['id_group'] = $groupId;
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->put(env('COLLECTION_SERVICE_URL') . "/$id", $data);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function delete_collection(Request $request, $id)
    {
        $collectionResponse = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('COLLECTION_SERVICE_URL') . "/$id", [
            'user_id' => auth()->id(),
        ]);

        if (!$collectionResponse->successful()) {
            return [
                'status' => $collectionResponse->status(),
                'body' => $collectionResponse->body(),
            ];
        }

        $collectionData = $collectionResponse->json();
        $groupId = $collectionData['collection']['id_group'] ?? null;

        $data = ['user_id' => auth()->id()];

        if ($groupId !== null) {
            if (!$this->isGroupAdmin($groupId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Solo un administrador del grupo puede eliminar esta colección',
                ], 403);
            }

            // Esta bandera solo se envía después de verificar el rol en el servicio de grupos.
            $data['group_admin_delete'] = true;
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->delete(env('COLLECTION_SERVICE_URL') . "/$id", $data);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function add_song(Request $request, $id){
        $collectionResponse = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('COLLECTION_SERVICE_URL') . "/$id", [
            'user_id' => auth() -> id()
        ]);

        if(!$collectionResponse -> successful()){
            return[
                'status' => $collectionResponse -> status(),
                'body' => $collectionResponse -> body()
            ];
        }

        $collectionData = $collectionResponse -> json();
        $groupId = $collectionData['collection']['id_group'] ?? null;

        $data = [
            'id_song' => $request -> id_song,
            'user_id' => auth() -> id(),
        ];

        if($groupId !== null){
            if(!$this -> isGroupMember($groupId)){
                return response() -> json([
                    'success' => false,
                    'message' => 'No perteneces a este grupo',
                ], 403);
            }

            $data['group_member_edit'] = true;
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> post(env('COLLECTION_SERVICE_URL') . "/$id/songs", $data);

        return [
            'status' => $response -> status(),
            'body' => $response -> body(),
        ];
    }

    public function remove_song($id, $songId)
    {
        $collectionResponse = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('COLLECTION_SERVICE_URL') . "/$id", [
            'user_id' => auth()->id(),
        ]);

        if (!$collectionResponse->successful()) {
            return [
                'status' => $collectionResponse->status(),
                'body' => $collectionResponse->body(),
            ];
        }

        $collectionData = $collectionResponse->json();
        $groupId = $collectionData['collection']['id_group'] ?? null;

        $data = ['user_id' => auth()->id()];

        if ($groupId !== null) {
            if (!$this->isGroupMember($groupId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'No perteneces a este grupo',
                ], 403);
            }

            $data['group_member_edit'] = true;
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->delete(env('COLLECTION_SERVICE_URL') . "/$id/songs/$songId", $data);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }

    public function reorder(Request $request, $id)
    {
        $collectionResponse = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->get(env('COLLECTION_SERVICE_URL') . "/$id", [
            'user_id' => auth()->id(),
        ]);

        if (!$collectionResponse->successful()) {
            return [
                'status' => $collectionResponse->status(),
                'body' => $collectionResponse->body(),
            ];
        }

        $collectionData = $collectionResponse->json();
        $groupId = $collectionData['collection']['id_group'] ?? null;

        $data = [
            'songs' => $request->input('songs'),
            'user_id' => auth()->id(),
        ];

        if ($groupId !== null) {
            if (!$this->isGroupMember($groupId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'No perteneces a este grupo',
                ], 403);
            }

            $data['group_member_edit'] = true;
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ])->put(env('COLLECTION_SERVICE_URL') . "/$id/songs/reorder", $data);

        return [
            'status' => $response->status(),
            'body' => $response->body(),
        ];
    }
}
