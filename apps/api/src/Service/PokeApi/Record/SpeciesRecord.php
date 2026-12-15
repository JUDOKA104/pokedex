<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * What the import keeps from "pokemon-species/{id}".
 */
final readonly class SpeciesRecord
{
    /**
     * @param list<int> $eggGroupIds
     * @param list<int> $varietyIds  the Pokémon of the species, its default form first
     */
    public function __construct(
        public int $id,
        public string $slug,
        public string $name,
        public ?string $genus,
        public ?string $description,
        public int $generation,
        public string $color,
        public string $growthRate,
        public ?int $genderRate,
        public int $captureRate,
        public ?int $baseHappiness,
        public ?int $hatchCounter,
        public bool $isBaby,
        public bool $isLegendary,
        public bool $isMythical,
        public int $evolutionChainId,
        public array $eggGroupIds,
        public array $varietyIds,
    ) {
    }
}
