<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\SongController;
use App\Http\Controllers\AuthorController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\TransposeController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
*/

//auth
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgotPassword', [AuthController::class, 'forgotPassword']);

Route::middleware(['auth:api'])->group(function () {
    //Auth
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/refresh', [AuthController::class, 'refresh']);

    //Song
    Route::get('/songs', [SongController::class, 'get_songs']);
    Route::get('/song/{id}', [SongController::class, 'get_song']);
    Route::post('/createSong', [SongController::class, 'create_song']);
    Route::put('/updateSong/{id}', [SongController::class, 'update_song']);
    Route::delete('/deleteSong/{id}', [SongController::class, 'delete_song']);

    //Author
    Route::get('/authors', [AuthorController::class, 'get_authors']);
    Route::post('/createAuthor', [AuthorController::class, 'create_author']);

    //Group
    Route::get('/groups', [GroupController::class, 'list_groups']);
    Route::post('/groups', [GroupController::class, 'create_group']);
    Route::get('/groups/{id}', [GroupController::class, 'get_group']);
    Route::put('/groups/{id}', [GroupController::class, 'update_group']);
    Route::delete('/groups/{id}', [GroupController::class, 'delete_group']);
    
    Route::post('/groups/{group_id}/members', [GroupController::class, 'add_member']);
    Route::put('/groups/{group_id}/members/{user_id}', [GroupController::class, 'update_member_permission']);
    Route::delete('/groups/{group_id}/members/{user_id}', [GroupController::class, 'remove_member']);

    //Collection
    Route::get('/collections/group/{groupId}', [CollectionController::class, 'get_group_collections']);
    Route::get('/collections', [CollectionController::class, 'get_collections']);
    Route::get('/collection/{id}', [CollectionController::class, 'get_collection']);
    Route::post('/createCollection', [CollectionController::class, 'create_collection']);
    Route::put('/updateCollection/{id}', [CollectionController::class, 'update_collection']);
    Route::delete('/deleteCollection/{id}', [CollectionController::class, 'delete_collection']);
    Route::post('/collection/{id}/addSong', [CollectionController::class, 'add_song']);
    Route::delete('/collection/{id}/removeSong/{id_song}', [CollectionController::class, 'remove_song']);

    //Transpose
    Route::post('/transpose', [TransposeController::class, 'transpose']);
    Route::get('/transpose/history', [TransposeController::class, 'history']);
    Route::get('/transpose/notes', [TransposeController::class, 'notes']);
});