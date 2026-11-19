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

        $data = $response->json();
        if (!$response->successful() || !collect($data['collections'] ?? [])->contains(fn ($c) => isset($c['id_group']))) {
            return ['status' => $response->status(), 'body' => $response->body()];
        }

        $groups = Http::withHeaders(['Authorization' => env('SERVICE_TOKEN')])
            ->get(env('GROUP_SERVICE_URL'), ['user_id' => auth()->id()])->throw();
        $roles = collect($groups->json('groups', []))->pluck('permission', 'id');
        $data['collections'] = collect($data['collections'])->map(function ($collection) use ($roles) {
            if (isset($collection['id_group'])) {
                $collection['group_permission'] = $roles->get($collection['id_group']);
                if ($collection['group_permission'] === null) {
                    return null;
                }
            }
            return $collection;
        })->filter()->values()->all();

        return ['status' => $response->status(), 'body' => json_encode($data)];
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

        if ($groupId !== null) {
            $permission = $this->groupPermission($groupId);
            if ($permission === null) {
                return response()->json(['message' => 'No perteneces a este grupo'], 403);
            }
            $data['collection']['group_permission'] = $permission;
        }

        return ['status' => $response->status(), 'body' => json_encode($data)];
    }

    public function create_collection(Request $request)
    {
        $groupId = $request->input('id_group');

        if ($groupId !== null) {
            $this->requireGroupEditor($groupId);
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

    private function groupPermission($groupId): ?string
    {
        $response = Http::withHeaders(['Authorization' => env('SERVICE_TOKEN')])
            ->get(env('GROUP_SERVICE_URL') . "/$groupId/", ['user_id' => auth()->id()]);

        if ($response->serverError()) {
            abort(503, 'No se pudieron verificar los permisos del grupo.');
        }

        if (!$response->successful()) {
            return null;
        }
        return collect($response->json('group.members', []))
            ->firstWhere('id_user', auth()->id())['permission'] ?? null;
    }

    private function requireGroupEditor($groupId): void
    {
        if (!in_array($this->groupPermission($groupId), ['editor', 'admin'], true)) {
            abort(403, 'Solo administradores y editores pueden modificar las colecciones del grupo.');
        }
    }

    public function get_group_collections($groupId)
    {
        if ($this->groupPermission($groupId) === null) {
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

        $current = Http::withHeaders(['Authorization' => env('SERVICE_TOKEN')])
            ->get(env('COLLECTION_SERVICE_URL') . "/$id", $data);

        if (!$current->successful()) {
            return ['status' => $current->status(), 'body' => $current->body()];
        }

        $currentGroupId = $current->json('collection.id_group');
        if ($currentGroupId !== null) {
            $this->requireGroupEditor($currentGroupId);
        }

        if ($request->has('name')) {
            $data['name'] = $request->input('name');
        }

        if ($request->exists('id_group')) {
            $groupId = $request->input('id_group');

            if ($groupId !== null) {
                $this->requireGroupEditor($groupId);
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
            if ($this->groupPermission($groupId) !== 'admin') {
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
            $this->requireGroupEditor($groupId);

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
            $this->requireGroupEditor($groupId);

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
            $this->requireGroupEditor($groupId);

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
