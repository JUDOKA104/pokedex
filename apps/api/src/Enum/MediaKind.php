<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * What a source is, which tells the media pipeline what to make of it (media/lib/profiles.mjs).
 */
enum MediaKind: string
{
    /** A large illustration (official artwork, Pokémon HOME): AVIF, in two sizes. */
    case Artwork = 'artwork';
    /** Pixel art or a small icon: lossless WebP, at its size. */
    case Sprite = 'sprite';
    /** An animated sprite of Pokémon Showdown: its GIF, kept as it is. */
    case Animated = 'animated';
    /** A cry: kept as it is, Ogg, WAV or MP3. */
    case Cry = 'cry';
}
