<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Enum\DamageClass;
use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\MoveRecord;
use App\Service\PokeApi\UnexpectedPayload;

/**
 * Reads "move/{id}".
 */
final readonly class MoveMapper
{
    public function __construct(
        private Localizer $localizer,
    ) {
    }

    public function map(Payload $move): MoveRecord
    {
        $slug = $move->string('name');

        return new MoveRecord(
            id: $move->int('id'),
            slug: $slug,
            name: $this->localizer->translate($move->list('names')) ?? $slug,
            description: $this->localizer->latestText($move->list('flavor_text_entries')),
            typeId: $move->idFromUrl('type.url'),
            damageClass: DamageClass::tryFrom($move->string('damage_class.name'))
                ?? throw new UnexpectedPayload(\sprintf('PokéAPI %s: unknown damage class.', $move->source)),
            power: $move->nullableInt('power'),
            accuracy: $move->nullableInt('accuracy'),
            pp: $move->nullableInt('pp'),
            priority: $move->int('priority'),
            generation: $move->idFromUrl('generation.url'),
        );
    }
}
