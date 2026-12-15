<?php

declare(strict_types=1);

namespace App\Dto;

use App\Enum\Locale;
use SensitiveParameter;

/**
 * POST /api/auth/register.
 */
final readonly class Registration
{
    public function __construct(
        #[Email]
        public string $email,
        #[Password]
        #[SensitiveParameter]
        public string $password,
        public Locale $locale = Locale::French,
    ) {
    }
}
