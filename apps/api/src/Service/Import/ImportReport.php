<?php

declare(strict_types=1);

namespace App\Service\Import;

/**
 * What an import saved, by kind of row.
 */
final readonly class ImportReport
{
    public function __construct(
        public int $species,
        public int $pokemon,
        public int $types,
        public int $abilities,
        public int $moves,
        /** The moves each Pokémon learns, summed. */
        public int $learnedMoves,
        public int $evolutions,
        public int $items,
        public int $eggGroups,
    ) {
    }

    /**
     * @return array<string, int> by label, for display
     */
    public function counts(): array
    {
        return [
            'Species' => $this->species,
            'Pokémon (forms included)' => $this->pokemon,
            'Types' => $this->types,
            'Abilities' => $this->abilities,
            'Moves' => $this->moves,
            'Moves learnt' => $this->learnedMoves,
            'Evolutions' => $this->evolutions,
            'Items (evolutions, Mega Stones)' => $this->items,
            'Egg groups' => $this->eggGroups,
        ];
    }
}
