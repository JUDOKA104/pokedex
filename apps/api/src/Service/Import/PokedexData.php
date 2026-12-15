<?php

declare(strict_types=1);

namespace App\Service\Import;

use App\Service\PokeApi\Record\AbilityRecord;
use App\Service\PokeApi\Record\EvolutionRecord;
use App\Service\PokeApi\Record\FormRecord;
use App\Service\PokeApi\Record\ItemRecord;
use App\Service\PokeApi\Record\MoveRecord;
use App\Service\PokeApi\Record\NamedRecord;
use App\Service\PokeApi\Record\PokemonRecord;
use App\Service\PokeApi\Record\SpeciesRecord;
use App\Service\PokeApi\Record\TypeRecord;

/**
 * Everything read from PokéAPI for one import, each list indexed by identifier.
 * Every identifier a record refers to has its own record here.
 */
final readonly class PokedexData
{
    /**
     * @param array<int, SpeciesRecord> $species
     * @param array<int, PokemonRecord> $pokemon
     * @param array<int, FormRecord>    $forms
     * @param list<EvolutionRecord>     $evolutions between imported species only
     * @param array<int, TypeRecord>    $types
     * @param array<int, AbilityRecord> $abilities
     * @param array<int, MoveRecord>    $moves
     * @param array<int, ItemRecord>    $items
     * @param array<int, NamedRecord>   $eggGroups
     * @param array<int, int>           $formItems  the item a form needs in battle, by Pokémon (see FormTriggers)
     * @param array<int, int>           $formMoves  the move a form needs instead, by Pokémon
     */
    public function __construct(
        public array $species,
        public array $pokemon,
        public array $forms,
        public array $evolutions,
        public array $types,
        public array $abilities,
        public array $moves,
        public array $items,
        public array $eggGroups,
        public array $formItems = [],
        public array $formMoves = [],
    ) {
    }
}
