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

        return[
            'status' => $response -> status(),
            'body' => $response -> body()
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

        $response = Http::withHeaders([
            'Authorization' => env('SERVICE_TOKEN'),
            'Content-Type' => 'application/json'
        ]) -> post(env('GROUP_SERVICE_URL') . "/$group_id/members/add/", [
            'id_user' => $request -> id_user,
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
