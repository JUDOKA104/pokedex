<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\User;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAccountStatusException;
use Symfony\Component\Security\Core\User\UserCheckerInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * A suspended account cannot sign in, with its password or its "remember me" cookie. Said only once the
 * password is known to be right: whoever tries an email learns nothing.
 */
final readonly class AccountChecker implements UserCheckerInterface
{
    public function checkPreAuth(UserInterface $user): void
    {
    }

    public function checkPostAuth(UserInterface $user, ?TokenInterface $token = null): void
    {
        if ($user instanceof User && null !== $user->suspendedAt) {
            throw new CustomUserMessageAccountStatusException('This account is suspended.');
        }
    }
}
