<?php

declare(strict_types=1);

namespace App\Dto;

use App\Enum\Locale;

/**
 * PATCH /api/account.
 */
final readonly class AccountSettings
{
    public function __construct(
        public Locale $locale,
    ) {
    }
}
