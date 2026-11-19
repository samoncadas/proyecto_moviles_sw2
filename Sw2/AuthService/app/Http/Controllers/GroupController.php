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

        if (!empty($body['group']['invitations'])) {
            $names = \App\Models\User::whereIn('id', array_column($body['group']['invitations'], 'recipient'))->pluck('name', 'id');
            foreach ($body['group']['invitations'] as &$invite) {
                $invite['name'] = $names[$invite['recipient']] ?? 'Usuario';
            }
            unset($invite);
        }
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

    private function invitationBlockIds(): array
    {
        $actor = (int) auth()->id();
        return \Illuminate\Support\Facades\DB::table('user_blocks')
            ->where('blocker_id', $actor)->orWhere('blocked_user_id', $actor)
            ->get(['blocker_id', 'blocked_user_id'])
            ->map(fn ($row) => (int) $row->blocker_id === $actor ? (int) $row->blocked_user_id : (int) $row->blocker_id)
            ->all();
    }

    public function add_member(Request $request, $group_id){

        $target = \App\Models\User::where('email', $request->email)->sharedLock()->first();

        if (!$target || in_array((int) $target->id, $this->invitationBlockIds(), true) || \Illuminate\Support\Facades\DB::table('account_deletions')->where('user_id', $target->id)->exists()) {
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

    public function invitations()
    {
        $response = Http::withHeaders(['Authorization' => env('SERVICE_TOKEN')])
            ->get(env('GROUP_SERVICE_URL') . '/invitations/', ['user_id' => auth()->id()]);
        $body = $response->json();
        if (!empty($body['invitations'])) {
            $blocked = $this->invitationBlockIds();
            $body['invitations'] = array_values(array_filter($body['invitations'],
                fn ($invite) => !in_array((int) $invite['sender'], $blocked, true)));
            $names = \App\Models\User::whereIn('id', array_column($body['invitations'], 'sender'))->pluck('name', 'id');
            foreach ($body['invitations'] as &$invite) {
                $invite['sender_name'] = $names[$invite['sender']] ?? 'Usuario';
            }
        }
        return response()->json($body, $response->status());
    }

    public function resolveInvitation(Request $request, $id, $invitation)
    {
        $data = $request->validate(['action' => 'required|in:accept,reject,cancel']);
        if ($data['action'] === 'accept') {
            $data['blocked_senders'] = $this->invitationBlockIds();
        }
        return $this->groupAction("/$id/invitations/$invitation/", $data);
    }

    public function leave(Request $request, $id)
    {
        $data = $request->validate(['successor_id' => 'nullable|integer|min:1', 'delete_empty' => 'boolean']);
        return $this->groupAction("/$id/leave/", $data);
    }

    private function groupAction($path, array $data)
    {
        $response = Http::withHeaders(['Authorization' => env('SERVICE_TOKEN')])
            ->post(env('GROUP_SERVICE_URL') . $path, $data + ['user_id' => auth()->id()]);
        return response()->json($response->json(), $response->status());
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
