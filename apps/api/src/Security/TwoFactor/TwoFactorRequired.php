<?php

declare(strict_types=1);

namespace App\Security\TwoFactor;

use Symfony\Component\Security\Core\Exception\AuthenticationException;

/**
 * The email and password are right, and the account asks for the code of its app: the web app asks for it,
 * then sends the three again.
 */
final class TwoFactorRequired extends AuthenticationException
{
    public function getMessageKey(): string
    {
        return 'Enter the code of your authenticator app.';
    }
}
