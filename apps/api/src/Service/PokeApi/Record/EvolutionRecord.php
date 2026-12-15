<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * One way for a species to evolve, from "evolution-chain/{id}".
 */
final readonly class EvolutionRecord
{
    /**
     * @param array<string, bool|int|string|list<string>> $conditions the other conditions, by PokéAPI name
     */
    public function __construct(
        public int $fromSpeciesId,
        public int $toSpeciesId,
        public int $position,
        public string $trigger,
        public ?int $minLevel,
        public ?int $itemId,
        public ?int $heldItemId,
        public ?int $knownMoveId,
        public array $conditions,
    ) {
    }
}
