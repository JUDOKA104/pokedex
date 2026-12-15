<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * How a move deals damage, if it does.
 */
enum DamageClass: string
{
    case Physical = 'physical';
    case Special = 'special';
    case Status = 'status';
}
