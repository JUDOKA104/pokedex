<?php

declare(strict_types=1);

namespace App\Service\Import;

use App\Entity\BaseStats;
use App\Entity\Sprites;
use App\Enum\FormKind;
use App\Enum\Locale;
use App\Service\PokeApi\Record\AbilityRecord;
use App\Service\PokeApi\Record\EvolutionRecord;
use App\Service\PokeApi\Record\ItemRecord;
use App\Service\PokeApi\Record\LearnedMoveRecord;
use App\Service\PokeApi\Record\MoveRecord;
use App\Service\PokeApi\Record\NamedRecord;
use App\Service\PokeApi\Record\PokemonAbilityRecord;
use App\Service\PokeApi\Record\PokemonRecord;
use App\Service\PokeApi\Record\SpeciesRecord;
use App\Service\PokeApi\Record\TypeRecord;
use Doctrine\DBAL\Connection;

/**
 * Saves what the reader found, in a single transaction: the rows are inserted or updated in place,
 * and the links of each imported row (texts, abilities, moves, evolutions…) are replaced. Only what changed
 * is written. The tables are written in the order of their foreign keys.
 *
 * When something changed, the version of the Pokédex moves on: the API derives its HTTP cache keys from it.
 */
final readonly class PokedexWriter
{
    public function __construct(
        private Connection $connection,
        private BulkWriter $writer,
        private DatasetVersion $version,
    ) {
    }

    public function write(PokedexData $data, ImportProgress $progress): ImportReport
    {
        $steps = [$this->writeReferences(...), $this->writeSpecies(...), $this->writePokemon(...), $this->writeEvolutions(...)];
        $progress->start('Saving', \count($steps));
        $this->connection->transactional(function () use ($steps, $data, $progress): void {
            $changes = 0;
            foreach ($steps as $step) {
                $changes += $step($data);
                $progress->advance();
            }
            if ($changes > 0) {
                $this->version->bump(DatasetVersion::POKEDEX);
            }
        });
        $progress->finish();

        return new ImportReport(
            species: \count($data->species),
            pokemon: \count($data->pokemon),
            types: \count($data->types),
            abilities: \count($data->abilities),
            moves: \count($data->moves),
            learnedMoves: array_sum(array_map(static fn (PokemonRecord $pokemon): int => \count($pokemon->moves), $data->pokemon)),
            evolutions: \count($data->evolutions),
            items: \count($data->items),
            eggGroups: \count($data->eggGroups),
        );
    }

    private function writeReferences(PokedexData $data): int
    {
        $changes = $this->writer->upsert('type', ['id'], array_values(array_map(static fn (TypeRecord $type): array => [
            'id' => $type->id,
            'slug' => $type->slug,
            'icon_url' => $type->iconUrl,
        ], $data->types)));
        $changes += $this->writeTexts('type_translation', 'type_id', array_map(static fn (TypeRecord $type): array => ['name' => $type->names], $data->types));

        // Every pair of imported types, 100 % unless PokéAPI says otherwise.
        $efficacy = [];
        foreach ($data->types as $attacking) {
            foreach ($data->types as $defending) {
                $efficacy[] = [
                    'attacking_type_id' => $attacking->id,
                    'defending_type_id' => $defending->id,
                    'factor' => $attacking->damageTo[$defending->id] ?? 100,
                ];
            }
        }
        $changes += $this->writer->replace('type_efficacy', ['attacking_type_id', 'defending_type_id'], 'attacking_type_id', array_keys($data->types), $efficacy);

        $changes += $this->writer->upsert('egg_group', ['id'], array_values(array_map(static fn (NamedRecord $group): array => [
            'id' => $group->id,
            'slug' => $group->slug,
        ], $data->eggGroups)));
        $changes += $this->writeTexts('egg_group_translation', 'egg_group_id', array_map(static fn (NamedRecord $group): array => ['name' => $group->names], $data->eggGroups));

        $changes += $this->writer->upsert('item', ['id'], array_values(array_map(static fn (ItemRecord $item): array => [
            'id' => $item->id,
            'slug' => $item->slug,
            'sprite_url' => $item->spriteUrl,
        ], $data->items)));
        $changes += $this->writeTexts('item_translation', 'item_id', array_map(static fn (ItemRecord $item): array => ['name' => $item->names], $data->items));

        $changes += $this->writer->upsert('ability', ['id'], array_values(array_map(static fn (AbilityRecord $ability): array => [
            'id' => $ability->id,
            'slug' => $ability->slug,
        ], $data->abilities)));
        $changes += $this->writeTexts('ability_translation', 'ability_id', array_map(static fn (AbilityRecord $ability): array => [
            'name' => $ability->names,
            'description' => $ability->descriptions,
        ], $data->abilities));

        $changes += $this->writer->upsert('move', ['id'], array_values(array_map(static fn (MoveRecord $move): array => [
            'id' => $move->id,
            'slug' => $move->slug,
            'type_id' => $move->typeId,
            'damage_class' => $move->damageClass->value,
            'power' => $move->power,
            'accuracy' => $move->accuracy,
            'pp' => $move->pp,
            'priority' => $move->priority,
            'generation' => $move->generation,
        ], $data->moves)));

        return $changes + $this->writeTexts('move_translation', 'move_id', array_map(static fn (MoveRecord $move): array => [
            'name' => $move->names,
            'description' => $move->descriptions,
        ], $data->moves));
    }

    private function writeSpecies(PokedexData $data): int
    {
        $changes = $this->writer->upsert('species', ['id'], array_values(array_map(static fn (SpeciesRecord $species): array => [
            'id' => $species->id,
            'slug' => $species->slug,
            'generation' => $species->generation,
            'color' => $species->color,
            'growth_rate' => $species->growthRate,
            'gender_rate' => $species->genderRate,
            'capture_rate' => $species->captureRate,
            'base_happiness' => $species->baseHappiness,
            'hatch_counter' => $species->hatchCounter,
            'is_baby' => $species->isBaby,
            'is_legendary' => $species->isLegendary,
            'is_mythical' => $species->isMythical,
            'evolution_chain_id' => $species->evolutionChainId,
        ], $data->species)));
        $changes += $this->writeTexts('species_translation', 'species_id', array_map(static fn (SpeciesRecord $species): array => [
            'name' => $species->names,
            'genus' => $species->genera,
            'description' => $species->descriptions,
        ], $data->species));

        $eggGroups = [];
        foreach ($data->species as $species) {
            foreach ($species->eggGroupIds as $eggGroupId) {
                $eggGroups[] = ['species_id' => $species->id, 'egg_group_id' => $eggGroupId];
            }
        }

        return $changes + $this->writer->replace('species_egg_group', ['species_id', 'egg_group_id'], 'species_id', array_keys($data->species), $eggGroups);
    }

    private function writePokemon(PokedexData $data): int
    {
        $changes = $this->writer->upsert('pokemon', ['id'], array_values(array_map(static fn (PokemonRecord $pokemon): array => [
            'id' => $pokemon->id,
            'species_id' => $pokemon->speciesId,
            'slug' => $pokemon->slug,
            ...self::form($pokemon, $data),
            'height' => $pokemon->height,
            'weight' => $pokemon->weight,
            'base_experience' => $pokemon->baseExperience,
            ...self::stats('stat_', $pokemon->stats),
            ...self::stats('effort_', $pokemon->effort),
            'primary_type_id' => $pokemon->typeIds[0],
            'secondary_type_id' => $pokemon->typeIds[1] ?? null,
            ...self::sprites($pokemon->sprites),
            'cry_url' => $pokemon->cryUrl,
            'cry_legacy_url' => $pokemon->cryLegacyUrl,
            'moves_version_group' => $pokemon->movesVersionGroup,
            'form_item_id' => $data->formItems[$pokemon->id] ?? null,
            'form_move_id' => $data->formMoves[$pokemon->id] ?? null,
        ], $data->pokemon)));
        $changes += $this->writeTexts('pokemon_translation', 'pokemon_id', array_map(fn (PokemonRecord $pokemon): array => $this->names($pokemon, $data), $data->pokemon));

        $abilities = $moves = [];
        foreach ($data->pokemon as $pokemon) {
            foreach ($pokemon->abilities as $ability) {
                $abilities[] = self::ability($pokemon, $ability);
            }
            foreach ($pokemon->moves as $move) {
                $moves[] = self::move($pokemon, $move);
            }
        }
        $pokemonIds = array_keys($data->pokemon);
        $changes += $this->writer->replace('pokemon_ability', ['pokemon_id', 'slot'], 'pokemon_id', $pokemonIds, $abilities);

        return $changes + $this->writer->replace('pokemon_move', ['pokemon_id', 'move_id', 'method'], 'pokemon_id', $pokemonIds, $moves);
    }

    private function writeEvolutions(PokedexData $data): int
    {
        return $this->writer->replace('evolution', ['from_species_id', 'to_species_id', 'position'], 'from_species_id', array_keys($data->species), array_map(static fn (EvolutionRecord $evolution): array => [
            'from_species_id' => $evolution->fromSpeciesId,
            'to_species_id' => $evolution->toSpeciesId,
            'position' => $evolution->position,
            'trigger' => $evolution->trigger,
            'min_level' => $evolution->minLevel,
            'item_id' => $evolution->itemId,
            'held_item_id' => $evolution->heldItemId,
            'known_move_id' => $evolution->knownMoveId,
            'conditions' => json_encode((object) $evolution->conditions, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_SLASHES | \JSON_UNESCAPED_UNICODE),
        ], $data->evolutions));
    }

    /**
     * Writes one row of texts per locale for each record, such as the name and description of an ability.
     *
     * @param array<int, array<string, array<string, string|null>>> $texts by record identifier, then column, then locale
     */
    private function writeTexts(string $table, string $key, array $texts): int
    {
        $rows = [];
        foreach ($texts as $id => $columns) {
            foreach (Locale::cases() as $locale) {
                $rows[] = [$key => $id, 'locale' => $locale->value, ...array_map(static fn (array $byLocale): ?string => $byLocale[$locale->value] ?? null, $columns)];
            }
        }

        return $this->writer->replace($table, [$key, 'locale'], $key, array_keys($texts), $rows);
    }

    /**
     * The default form takes the name of its species. Another form takes its own, such as "Méga-Florizarre",
     * or the name of its species followed by the name of the form.
     *
     * @return array{name: array<string, string>, form_name: array<string, string|null>}
     */
    private function names(PokemonRecord $pokemon, PokedexData $data): array
    {
        $species = $data->species[$pokemon->speciesId];
        $form = $data->forms[$pokemon->formId] ?? null;
        $names = [];
        foreach ($species->names as $locale => $speciesName) {
            $names[$locale] = $pokemon->isDefault
                ? $speciesName
                : ($form->names[$locale] ?? trim($speciesName.' '.($form->formNames[$locale] ?? '')));
        }

        return ['name' => $names, 'form_name' => $form->formNames ?? []];
    }

    /**
     * @return array{form_kind: string, is_battle_only: bool}
     */
    private static function form(PokemonRecord $pokemon, PokedexData $data): array
    {
        $form = $data->forms[$pokemon->formId] ?? null;

        return [
            'form_kind' => FormKind::of($pokemon->slug, $pokemon->isDefault, $form->isMega ?? false)->value,
            'is_battle_only' => $form->isBattleOnly ?? false,
        ];
    }

    /**
     * @return array<string, int>
     */
    private static function stats(string $prefix, BaseStats $stats): array
    {
        return [
            $prefix.'hp' => $stats->hp,
            $prefix.'attack' => $stats->attack,
            $prefix.'defense' => $stats->defense,
            $prefix.'special_attack' => $stats->specialAttack,
            $prefix.'special_defense' => $stats->specialDefense,
            $prefix.'speed' => $stats->speed,
        ];
    }

    /**
     * @return array<string, string|null>
     */
    private static function sprites(Sprites $sprites): array
    {
        return [
            'sprite_artwork' => $sprites->artwork,
            'sprite_artwork_shiny' => $sprites->artworkShiny,
            'sprite_home' => $sprites->home,
            'sprite_home_shiny' => $sprites->homeShiny,
            'sprite_animated' => $sprites->animated,
            'sprite_animated_back' => $sprites->animatedBack,
            'sprite_animated_shiny' => $sprites->animatedShiny,
            'sprite_animated_back_shiny' => $sprites->animatedBackShiny,
            'sprite_pixel' => $sprites->pixel,
        ];
    }

    /**
     * @return array<string, bool|int>
     */
    private static function ability(PokemonRecord $pokemon, PokemonAbilityRecord $ability): array
    {
        return ['pokemon_id' => $pokemon->id, 'slot' => $ability->slot, 'ability_id' => $ability->abilityId, 'is_hidden' => $ability->isHidden];
    }

    /**
     * @return array<string, int|string>
     */
    private static function move(PokemonRecord $pokemon, LearnedMoveRecord $move): array
    {
        return ['pokemon_id' => $pokemon->id, 'move_id' => $move->moveId, 'method' => $move->method->value, 'level' => $move->level];
    }
}
