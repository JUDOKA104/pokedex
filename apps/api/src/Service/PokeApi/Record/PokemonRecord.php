<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

use App\Entity\BaseStats;
use App\Entity\Sprites;

/**
 * What the import keeps from "pokemon/{id}": one form of a species.
 */
final readonly class PokemonRecord
{
    /**
     * @param non-empty-list<int>        $typeIds   in slot order: the first one is the primary type
     * @param list<PokemonAbilityRecord> $abilities
     * @param list<LearnedMoveRecord>    $moves     in the game of $movesVersionGroup
     */
    public function __construct(
        public int $id,
        public int $speciesId,
        /** The "pokemon-form" resource with the names of the form. */
        public int $formId,
        public string $slug,
        public bool $isDefault,
        public int $height,
        public int $weight,
        public ?int $baseExperience,
        public BaseStats $stats,
        public BaseStats $effort,
        public array $typeIds,
        public array $abilities,
        public Sprites $sprites,
        public ?string $cryUrl,
        public ?string $cryLegacyUrl,
        public ?string $movesVersionGroup,
        public array $moves,
    ) {
    }
}
