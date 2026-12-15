<?php

declare(strict_types=1);

namespace App\Validator;

use Attribute;
use Symfony\Component\Validator\Constraint;

/**
 * The members of a team exist, and hold each species once: Florizarre and Méga-Florizarre are the same species.
 */
#[Attribute(Attribute::TARGET_PROPERTY | Attribute::TARGET_PARAMETER)]
final class TeamMembers extends Constraint
{
    public const string UNKNOWN_POKEMON_ERROR = 'unknown_pokemon';

    public const string DUPLICATE_SPECIES_ERROR = 'duplicate_species';

    protected const array ERROR_NAMES = [
        self::UNKNOWN_POKEMON_ERROR => 'UNKNOWN_POKEMON_ERROR',
        self::DUPLICATE_SPECIES_ERROR => 'DUPLICATE_SPECIES_ERROR',
    ];
}
