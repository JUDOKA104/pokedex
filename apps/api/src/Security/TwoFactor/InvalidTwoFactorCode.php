<?php

declare(strict_types=1);

namespace App\Security\TwoFactor;

use Symfony\Component\Security\Core\Exception\AuthenticationException;

/**
 * Neither a code of the app for now (nor one already used), nor a backup code left.
 */
final class InvalidTwoFactorCode extends AuthenticationException
{
    public function getMessageKey(): string
    {
        return 'Wrong code.';
    }
}
