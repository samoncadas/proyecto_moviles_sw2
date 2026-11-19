<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('account_deletions', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained('users')->cascadeOnDelete();
            $table->foreignId('recipient_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->uuid('operation_id')->unique();
            $table->string('step');
            $table->json('deleted_group_ids')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('account_deletions');
    }
};
