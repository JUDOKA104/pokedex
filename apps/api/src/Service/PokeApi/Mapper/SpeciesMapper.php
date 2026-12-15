<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\SpeciesRecord;

/**
 * Reads "pokemon-species/{id}".
 */
final readonly class SpeciesMapper
{
    public function __construct(
        private Localizer $localizer,
    ) {
    }

    public function map(Payload $species): SpeciesRecord
    {
        $slug = $species->string('name');
        $genderRate = $species->int('gender_rate');
        $varieties = $species->list('varieties');
        // The default form first.
        usort($varieties, static fn (Payload $a, Payload $b): int => $b->bool('is_default') <=> $a->bool('is_default'));

        return new SpeciesRecord(
            id: $species->int('id'),
            slug: $slug,
            name: $this->localizer->translate($species->list('names')) ?? $slug,
            genus: $this->localizer->translate($species->list('genera'), 'genus'),
            description: $this->localizer->latestText($species->list('flavor_text_entries')),
            generation: $species->idFromUrl('generation.url'),
            color: $species->string('color.name'),
            growthRate: $species->string('growth_rate.name'),
            genderRate: -1 === $genderRate ? null : $genderRate,
            captureRate: $species->int('capture_rate'),
            baseHappiness: $species->nullableInt('base_happiness'),
            hatchCounter: $species->nullableInt('hatch_counter'),
            isBaby: $species->bool('is_baby'),
            isLegendary: $species->bool('is_legendary'),
            isMythical: $species->bool('is_mythical'),
            evolutionChainId: $species->idFromUrl('evolution_chain.url'),
            eggGroupIds: array_map(static fn (Payload $group): int => $group->idFromUrl('url'), $species->list('egg_groups')),
            varietyIds: array_map(static fn (Payload $variety): int => $variety->idFromUrl('pokemon.url'), $varieties),
        );
    }
}
