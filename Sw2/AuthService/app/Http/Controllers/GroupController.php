<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;


class GroupController extends Controller
{
    
    public function list_groups(){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('GROUP_SERVICE_URL'), [
            'user_id' => auth()->id()
        ]);

        return[
            'status' => $response->status(),
            'body' => $response->body()
        ];
    }

    public function create_group(Request $request){

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> post(env('GROUP_SERVICE_URL'). '/create/',[
            'name' => $request -> name,
            'user_id' => auth()->id()
        ]);
        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function get_group($id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> get(env('GROUP_SERVICE_URL') . "/$id/", [
            'user_id' => auth()->id()
        ]);

        $body = json_decode($response->body(), true);

        $key = isset($body['group']['members']) ? 'group' : null;
        $membersList = $key ? $body['group']['members'] : ($body['members'] ?? null);
        if ($membersList) {
            $userIds = array_column($membersList, 'id_user');
            $users = \App\Models\User::whereIn('id', $userIds)->pluck('name', 'id');
            foreach ($membersList as $i => $member) {
                $membersList[$i]['name'] = $users[$member['id_user']] ?? 'Usuario #' . $member['id_user'];
            }
            if ($key) {
                $body['group']['members'] = $membersList;
            } else {
                $body['members'] = $membersList;
            }
        }

        return [
            'status' => $response->status(),
            'body' => json_encode($body)
        ];
    }

    public function update_group(Request $request, $id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> put(env('GROUP_SERVICE_URL') . "/$id/update/", [
            'name' => $request -> name,
            'user_id' => auth()->id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function delete_group($id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
        ]) -> delete(env('GROUP_SERVICE_URL') . "/$id/delete/", [
            'user_id' => auth()->id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function add_member(Request $request, $group_id){

        $target = \App\Models\User::where('email', $request->email)->sharedLock()->first();

        if (!$target || \Illuminate\Support\Facades\DB::table('account_deletions')->where('user_id', $target->id)->exists()) {
            return [
                'status' => 404,
                'body' => json_encode(['message' => 'No existe un usuario con ese correo'])
            ];
        }

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
            'Content-Type' => 'application/json'
        ]) -> post(env('GROUP_SERVICE_URL') . "/$group_id/members/add/", [
            'id_user' => $target->id,
            'permission' => $request -> permission,
            'user_id' => auth()->id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function update_member_permission(Request $request, $group_id, $user_id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> put(env('GROUP_SERVICE_URL') . "/$group_id/members/$user_id/permission/", [
            'permission' => $request -> permission,
            'user_id' => auth()->id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }

    public function remove_member(Request $request, $group_id, $user_id){
        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN')
        ]) -> delete(env('GROUP_SERVICE_URL') . "/$group_id/members/$user_id/remove/", [
            'user_id' => auth()->id()
        ]);

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
        ];
    }
}
