<?php

declare(strict_types=1);

namespace App\Command;

/**
 * Where pokedex:export writes the archive, and pokedex:load reads it.
 */
final class PokedexArchiveFile
{
    /** In the folder of the API, out of Git: made by CI, and carried by the production image. */
    public const string DEFAULT = 'data/pokedex.gz';

    public static function path(string $projectDir, string $file): string
    {
        return str_starts_with($file, '/') || preg_match('~^[A-Za-z]:[\\\\/]~', $file) ? $file : $projectDir.'/'.$file;
    }
}
