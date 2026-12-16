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
        public bool $twoFactor,
        /** The backup codes not used yet, while two-factor sign-in is on. */
        public int $backupCodes,
        /** Shows the link to the administration; the API checks the role on each of its requests. */
        public bool $admin,
    ) {
    }

    public static function of(User $user): self
    {
        return new self($user->email, $user->locale->value, $user->createdAt->format(\DATE_RFC3339), $user->hasTwoFactor(), $user->backupCodesLeft(), $user->isAdmin());
    }
}
