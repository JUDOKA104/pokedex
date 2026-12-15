<?php

declare(strict_types=1);

namespace App\Dto;

use SensitiveParameter;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * DELETE /api/account: deleting an account takes its password.
 */
final readonly class PasswordConfirmation
{
    public function __construct(
        #[Assert\NotBlank]
        #[SensitiveParameter]
        public string $password,
    ) {
    }
}
