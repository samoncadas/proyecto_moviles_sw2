<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\SongController;
use App\Http\Controllers\AuthorController;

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
});