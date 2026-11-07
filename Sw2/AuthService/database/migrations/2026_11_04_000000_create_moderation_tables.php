<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('content_reports', function (Blueprint $table){
            $table -> id();
            $table -> foreignId('reporter_id')
                -> nullable()
                -> constrained('users')
                -> nullOnDelete();
            
            $table -> string('target_type', 30);
            $table -> string('target_id', 100);
            $table -> foreignId('reported_user_id')
                -> nullable()
                -> constrained('users')
                -> nullOnDelete();
            
            $table -> string('reason', 50);
            $table -> text('details') ->  nullable();
            $table -> string('status', 20) -> default('pending');
            $table -> foreignId('reviewed_by')
                -> nullable()
                -> constrained('users')
                -> nullOnDelete();
            $table -> text('admin_note') -> nullable();
            $table -> timestamp('reviewed_at') -> nullable();
            $table -> timestamps();

            $table -> index(['status', 'created_at']);
            $table -> index(['target_type', 'target_id']);

        });

        Schema::create('user_blocks', function (Blueprint $table){
            $table -> id();
            $table -> foreignId('blocker_id')
                -> constrained('users')
                -> cascadeOnDelete();
            $table -> foreignId('blocked_user_id')
                -> constrained('users')
                -> cascadeOnDelete();
            $table -> timestamps();

            $table -> unique(['blocker_id', 'blocked_user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_blocks');
        Schema::dropIfExists('content_reports');
    }
};