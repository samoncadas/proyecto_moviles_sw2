<?php

namespace App\Console\Commands;

use App\Services\AccountDeletion;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ResumeAccountDeletions extends Command
{
    protected $signature = 'accounts:resume-deletions';
    protected $description = 'Completar las eliminaciones de cuenta pendientes';

    public function handle(AccountDeletion $deletion): void
    {
        foreach (DB::table('account_deletions')->lazyById(100, 'user_id') as $plan) {
            try {
                $deletion->resume($plan->user_id);
            } catch (\Throwable $error) {
                report($error);
            }
        }
    }
}
