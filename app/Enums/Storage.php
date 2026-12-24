<?php

namespace App\Enums;

enum Storage: string
{
    case Ambient = 'ambient';
    case Fresh = 'fresh';
    case Frozen = 'frozen';

    public function needsCooling(): bool
    {
        return $this !== self::Ambient;
    }
}
