<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * The versions the media pipeline makes of a source.
 */
enum MediaVariant: string
{
    /** Small, for lists and grids: 256 pixels. */
    case Thumb = 'thumb';
    /** At the size of the source. */
    case Full = 'full';
}
