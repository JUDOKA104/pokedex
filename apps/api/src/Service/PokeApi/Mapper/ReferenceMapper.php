<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\AbilityRecord;
use App\Service\PokeApi\Record\ItemRecord;
use App\Service\PokeApi\Record\NamedRecord;
use App\Service\PokeApi\Record\TypeRecord;

/**
 * Reads the small resources the Pokémon refer to: types, abilities, items and egg groups.
 */
final readonly class ReferenceMapper
{
    /** Damage in percent, by damage relation of PokéAPI. */
    private const array DAMAGE = ['no_damage_to' => 0, 'half_damage_to' => 50, 'double_damage_to' => 200];

    public function __construct(
        private Localizer $localizer,
    ) {
    }

    public function type(Payload $type): TypeRecord
    {
        $damageTo = [];
        foreach (self::DAMAGE as $relation => $factor) {
            foreach ($type->list('damage_relations.'.$relation) as $defending) {
                $damageTo[$defending->idFromUrl('url')] = $factor;
            }
        }

        $slug = $type->string('name');

        return new TypeRecord(
            id: $type->int('id'),
            slug: $slug,
            names: $this->localizer->names($type->list('names'), $slug),
            iconUrl: $type->nullableString('sprites.generation-ix.scarlet-violet.symbol_icon'),
            damageTo: $damageTo,
        );
    }

    public function ability(Payload $ability): AbilityRecord
    {
        $slug = $ability->string('name');

        return new AbilityRecord(
            id: $ability->int('id'),
            slug: $slug,
            names: $this->localizer->names($ability->list('names'), $slug),
            descriptions: $this->localizer->latestTexts($ability->list('flavor_text_entries')),
        );
    }

    public function item(Payload $item): ItemRecord
    {
        $slug = $item->string('name');

        return new ItemRecord(
            id: $item->int('id'),
            slug: $slug,
            names: $this->localizer->names($item->list('names'), $slug),
            spriteUrl: $item->nullableString('sprites.default'),
            descriptions: $this->localizer->latestTexts($item->list('flavor_text_entries'), 'text'),
        );
    }

    public function eggGroup(Payload $eggGroup): NamedRecord
    {
        $slug = $eggGroup->string('name');

        return new NamedRecord(
            id: $eggGroup->int('id'),
            slug: $slug,
            names: $this->localizer->names($eggGroup->list('names'), $slug),
        );
    }
}
