<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * An ability of a Pokémon, from "pokemon/{id}".
 */
final readonly class PokemonAbilityRecord
{
    public function __construct(
        public int $abilityId,
        public int $slot,
        public bool $isHidden,
    ) {
    }
}
