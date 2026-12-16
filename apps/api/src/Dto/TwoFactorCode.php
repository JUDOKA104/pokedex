<?php

declare(strict_types=1);

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * PUT /api/account/two-factor: the first code of the app, which proves the secret was saved.
 */
final readonly class TwoFactorCode
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Length(max: 32)]
        public string $code,
    ) {
    }
}
