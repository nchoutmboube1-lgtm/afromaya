<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

#[Signature('shop:admin {email : Adresse e-mail de l’administrateur}')]
#[Description('Crée un administrateur du tableau de bord, ou change son mot de passe')]
class CreateAdmin extends Command
{
    public function handle(): int
    {
        $password = (string) $this->secret('Mot de passe (10 caractères minimum)');
        $validator = Validator::make(
            ['email' => $this->argument('email'), 'password' => $password],
            ['email' => ['required', 'email'], 'password' => ['required', Password::defaults()]],
        );

        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }

        $user = User::firstOrNew(['email' => $this->argument('email')]);
        $user->name ??= 'Admin';
        $user->password = $password;
        $user->forceFill(['role' => Role::Admin, 'active' => true, 'locale' => 'fr'])->save();

        $this->info("Compte prêt : {$user->email}. Connexion sur ".url('/admin'));

        return self::SUCCESS;
    }
}
