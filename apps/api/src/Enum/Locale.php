<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * The languages of the site. The import keeps the texts of each one, and the API serves them.
 * Adding a language takes a new case here, then a new import.
 */
enum Locale: string
{
    case French = 'fr';
    case English = 'en';
}
