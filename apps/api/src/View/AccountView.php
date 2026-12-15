<?php

declare(strict_types=1);

namespace App\View;

use App\Entity\User;

/**
 * An account, as the API shows it to its owner.
 */
final readonly class AccountView
{
    public function __construct(
        public string $email,
        public string $locale,
        public string $createdAt,
    ) {
    }

    public static function of(User $user): self
    {
        return new self($user->email, $user->locale->value, $user->createdAt->format(\DATE_RFC3339));
    }
}
