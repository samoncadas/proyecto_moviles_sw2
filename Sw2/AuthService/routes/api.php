<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\SongController;
use App\Http\Controllers\AuthorController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\ModerationController;

//auth
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgotPassword', [AuthController::class, 'forgotPassword']);
Route::post('/resetPasswordWithCode', [AuthController::class, 'resetPasswordWithCode']) -> middleware('throttle:10,1');
Route::post('/verifyEmail', [AuthController::class, 'verifyEmail']) -> middleware('throttle:10,1');
Route::post('/resendVerificationCode', [AuthController::class, 'resendVerificationCode']) -> middleware('throttle:2,1');


Route::middleware(['auth:api'])->group(function () {
    //Auth
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/refresh', [AuthController::class, 'refresh']);
    Route::post('/acceptTerms', [AuthController::class, 'acceptedTerms']);
    Route::delete('/account', [AuthController::class, 'deleteAccount']);

    //Song
    Route::get('/songs', [SongController::class, 'get_songs']);
    Route::get('/song/{id}', [SongController::class, 'get_song']);

    //Author
    Route::get('/authors', [AuthorController::class, 'get_authors']);

    //Group
    Route::get('/group-invitations', [GroupController::class, 'invitations']);
    Route::get('/groups', [GroupController::class, 'list_groups']);
    Route::get('/groups/{id}', [GroupController::class, 'get_group']);
    
    

    //Collection
    Route::get('/collections/group/{groupId}', [CollectionController::class, 'get_group_collections']);
    Route::get('/collections', [CollectionController::class, 'get_collections']);
    Route::get('/collection/{id}', [CollectionController::class, 'get_collection']);
    

    Route::middleware(['terms.accepted'])->group(function (){
        
        //Song
        Route::post('/createSong', [SongController::class, 'create_song']);
        Route::put('/updateSong/{id}', [SongController::class, 'update_song']);
        Route::delete('/deleteSong/{id}', [SongController::class, 'delete_song']);
        
        //Author
        Route::post('/createAuthor', [AuthorController::class, 'create_author']);
        
        //Group
        Route::post('/groups/{id}/leave', [GroupController::class, 'leave'])->whereNumber('id');
        Route::post('/groups/{id}/invitations/{invitation}', [GroupController::class, 'resolveInvitation'])->whereNumber('id')->whereNumber('invitation');
        Route::post('/groups', [GroupController::class, 'create_group']);
        Route::put('/groups/{id}', [GroupController::class, 'update_group']);
        Route::delete('/groups/{id}', [GroupController::class, 'delete_group']);
        Route::post('/groups/{group_id}/members', [GroupController::class, 'add_member']);
        Route::put('/groups/{group_id}/members/{user_id}', [GroupController::class, 'update_member_permission']);
        Route::delete('/groups/{group_id}/members/{user_id}', [GroupController::class, 'remove_member']);
        
        //Collection
        Route::post('/createCollection', [CollectionController::class, 'create_collection']);
        Route::put('/updateCollection/{id}', [CollectionController::class, 'update_collection']);
        Route::delete('/deleteCollection/{id}', [CollectionController::class, 'delete_collection']);
        Route::post('/collection/{id}/addSong', [CollectionController::class, 'add_song']);
        Route::delete('/collection/{id}/removeSong/{id_song}', [CollectionController::class, 'remove_song']);
        Route::put('/collection/{id}/reorder', [CollectionController::class, 'reorder']);

        //Denuncias y bloqueos
        Route::post('/reports', [ModerationController::class, 'storeReport']);
        Route::get('/users/blocked', [ModerationController::class, 'blockedUsers']);
        Route::post('/users/{userId}/block', [ModerationController::class, 'blockUser']);
        Route::delete('/users/{userId}/block', [ModerationController::class, 'unblockUser']);
        
        //Moderación solo para administradores
        Route::middleware(['admin']) -> group(function () {
            Route::get('/moderation/reports/{reportId}/songs/{songId}', [ModerationController::class, 'reportSong'])->whereNumber('reportId')->whereNumber('songId');
            Route::get('/moderation/reports/{reportId}', [ModerationController::class, 'reportDetail'])->whereNumber('reportId');
            Route::get('/moderation/reports', [ModerationController::class, 'reports']);
            Route::patch('/moderation/reports/{reportId}', [ModerationController::class, 'updateReport']);
            Route::delete('/moderation/reports/{reportId}/content', [ModerationController::class, 'removeReportedContent']);
        });

    });
});