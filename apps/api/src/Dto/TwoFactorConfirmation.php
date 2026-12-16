<?php

declare(strict_types=1);

namespace App\Dto;

use SensitiveParameter;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * New backup codes, or two-factor sign-in turned off: the password and a code (of the app, or a backup code).
 * The password alone is not enough: whoever learned it, with a stolen cookie, could not take the second factor away.
 */
final readonly class TwoFactorConfirmation
{
    public function __construct(
        #[Assert\NotBlank]
        #[SensitiveParameter]
        public string $password,
        #[Assert\NotBlank]
        #[Assert\Length(max: 32)]
        #[SensitiveParameter]
        public string $code,
    ) {
    }
}
