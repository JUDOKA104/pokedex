<?php

declare(strict_types=1);

namespace App\Dto;

use SensitiveParameter;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * PUT /api/account/password.
 */
final readonly class PasswordChange
{
    public function __construct(
        #[Assert\NotBlank]
        #[SensitiveParameter]
        public string $currentPassword,
        #[Password]
        #[Assert\NotEqualTo(propertyPath: 'currentPassword', message: 'The new password must differ from the current one.')]
        #[SensitiveParameter]
        public string $newPassword,
    ) {
    }
}
