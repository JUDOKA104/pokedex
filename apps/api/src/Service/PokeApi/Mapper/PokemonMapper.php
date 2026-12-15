<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Entity\BaseStats;
use App\Entity\Sprites;
use App\Enum\LearnMethod;
use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\LearnedMoveRecord;
use App\Service\PokeApi\Record\PokemonAbilityRecord;
use App\Service\PokeApi\Record\PokemonRecord;
use App\Service\PokeApi\UnexpectedPayload;

/**
 * Reads "pokemon/{id}": measures, stats, types, abilities, images, cries and moves.
 */
final readonly class PokemonMapper
{
    /**
     * The moves come from a single game: the latest main series game with full learnsets,
     * else the most recent game the Pokémon learns moves in.
     */
    private const string PREFERRED_VERSION_GROUP = 'scarlet-violet';

    private const array STATS = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'];

    /**
     * @param array<string, int> $versionGroupOrder the release order of each game, by PokéAPI name
     */
    public function map(Payload $pokemon, array $versionGroupOrder): PokemonRecord
    {
        $typeIds = array_map(static fn (Payload $type): int => $type->idFromUrl('type.url'), $this->bySlot($pokemon->list('types')));
        if ([] === $typeIds) {
            throw new UnexpectedPayload(\sprintf('PokéAPI %s: no type.', $pokemon->source));
        }

        $forms = $pokemon->list('forms');
        $versionGroup = $this->movesVersionGroup($pokemon, $versionGroupOrder);

        return new PokemonRecord(
            id: $pokemon->int('id'),
            speciesId: $pokemon->idFromUrl('species.url'),
            formId: ($forms[0] ?? throw new UnexpectedPayload(\sprintf('PokéAPI %s: no form.', $pokemon->source)))->idFromUrl('url'),
            slug: $pokemon->string('name'),
            isDefault: $pokemon->bool('is_default'),
            height: $pokemon->int('height'),
            weight: $pokemon->int('weight'),
            baseExperience: $pokemon->nullableInt('base_experience'),
            stats: $this->stats($pokemon, 'base_stat'),
            effort: $this->stats($pokemon, 'effort'),
            typeIds: $typeIds,
            abilities: array_map(
                static fn (Payload $ability): PokemonAbilityRecord => new PokemonAbilityRecord(
                    abilityId: $ability->idFromUrl('ability.url'),
                    slot: $ability->int('slot'),
                    isHidden: $ability->bool('is_hidden'),
                ),
                $this->bySlot($pokemon->list('abilities')),
            ),
            sprites: new Sprites(
                artwork: $pokemon->nullableString('sprites.other.official-artwork.front_default'),
                artworkShiny: $pokemon->nullableString('sprites.other.official-artwork.front_shiny'),
                home: $pokemon->nullableString('sprites.other.home.front_default'),
                homeShiny: $pokemon->nullableString('sprites.other.home.front_shiny'),
                animated: $pokemon->nullableString('sprites.other.showdown.front_default'),
                animatedBack: $pokemon->nullableString('sprites.other.showdown.back_default'),
                animatedShiny: $pokemon->nullableString('sprites.other.showdown.front_shiny'),
                animatedBackShiny: $pokemon->nullableString('sprites.other.showdown.back_shiny'),
                pixel: $pokemon->nullableString('sprites.front_default'),
            ),
            cryUrl: $pokemon->nullableString('cries.latest'),
            cryLegacyUrl: $pokemon->nullableString('cries.legacy'),
            movesVersionGroup: $versionGroup,
            moves: null === $versionGroup ? [] : $this->moves($pokemon, $versionGroup),
        );
    }

    private function stats(Payload $pokemon, string $field): BaseStats
    {
        $values = [];
        foreach ($pokemon->list('stats') as $stat) {
            $values[$stat->string('stat.name')] = $stat->int($field);
        }
        foreach (self::STATS as $name) {
            if (!isset($values[$name])) {
                throw new UnexpectedPayload(\sprintf('PokéAPI %s: no "%s" stat.', $pokemon->source, $name));
            }
        }

        return new BaseStats(
            hp: $values['hp'],
            attack: $values['attack'],
            defense: $values['defense'],
            specialAttack: $values['special-attack'],
            specialDefense: $values['special-defense'],
            speed: $values['speed'],
        );
    }

    /**
     * The preferred game if the Pokémon learns moves in it, else the most recent one.
     * Not by identifier: PokéAPI numbers some old games after the new ones.
     *
     * @param array<string, int> $versionGroupOrder
     */
    private function movesVersionGroup(Payload $pokemon, array $versionGroupOrder): ?string
    {
        $versionGroups = [];
        foreach ($pokemon->list('moves') as $move) {
            foreach ($move->list('version_group_details') as $detail) {
                $name = $detail->string('version_group.name');
                $versionGroups[$name] = $versionGroupOrder[$name] ?? 0;
            }
        }
        if (isset($versionGroups[self::PREFERRED_VERSION_GROUP])) {
            return self::PREFERRED_VERSION_GROUP;
        }
        arsort($versionGroups);

        return array_key_first($versionGroups);
    }

    /**
     * @return list<LearnedMoveRecord> one per move and method, with the lowest level
     */
    private function moves(Payload $pokemon, string $versionGroup): array
    {
        $moves = [];
        foreach ($pokemon->list('moves') as $move) {
            $moveId = $move->idFromUrl('move.url');
            foreach ($move->list('version_group_details') as $detail) {
                if ($versionGroup !== $detail->string('version_group.name')) {
                    continue;
                }
                $method = LearnMethod::fromSlug($detail->string('move_learn_method.name'));
                $level = LearnMethod::LevelUp === $method ? $detail->int('level_learned_at') : 0;
                $key = $moveId.'/'.$method->value;
                if (!isset($moves[$key]) || $level < $moves[$key]->level) {
                    $moves[$key] = new LearnedMoveRecord($moveId, $method, $level);
                }
            }
        }

        return array_values($moves);
    }

    /**
     * @param list<Payload> $entries entries with a "slot" field
     *
     * @return list<Payload> sorted by slot
     */
    private function bySlot(array $entries): array
    {
        usort($entries, static fn (Payload $a, Payload $b): int => $a->int('slot') <=> $b->int('slot'));

        return $entries;
    }
}
