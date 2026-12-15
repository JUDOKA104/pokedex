<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

use App\Enum\LearnMethod;

/**
 * A move a Pokémon learns, from "pokemon/{id}".
 */
final readonly class LearnedMoveRecord
{
    public function __construct(
        public int $moveId,
        public LearnMethod $method,
        /** The level for LearnMethod::LevelUp (0: on evolving), 0 otherwise. */
        public int $level,
    ) {
    }
}
