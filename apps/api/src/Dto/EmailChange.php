<?php

declare(strict_types=1);

namespace App\Dto;

use SensitiveParameter;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * PUT /api/account/email: the new address, confirmed by the password.
 */
final readonly class EmailChange
{
    public function __construct(
        #[Assert\NotBlank]
        #[SensitiveParameter]
        public string $password,
        #[Email]
        public string $email,
    ) {
    }
}
