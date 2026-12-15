<?php

declare(strict_types=1);

namespace App\Service\Import;

use App\Service\PokeApi\Mapper\EvolutionMapper;
use App\Service\PokeApi\Mapper\FormMapper;
use App\Service\PokeApi\Mapper\MoveMapper;
use App\Service\PokeApi\Mapper\PokemonMapper;
use App\Service\PokeApi\Mapper\ReferenceMapper;
use App\Service\PokeApi\Mapper\SpeciesMapper;
use App\Service\PokeApi\Payload;
use App\Service\PokeApi\PokeApiClient;
use App\Service\PokeApi\Record\EvolutionRecord;
use App\Service\PokeApi\Record\ItemRecord;
use App\Service\PokeApi\Record\LearnedMoveRecord;
use App\Service\PokeApi\Record\MoveRecord;
use App\Service\PokeApi\Record\PokemonAbilityRecord;
use App\Service\PokeApi\Record\PokemonRecord;
use App\Service\PokeApi\Record\SpeciesRecord;
use Closure;

/**
 * Reads the Pokédex from PokéAPI, in four waves: each one needs the identifiers found by the previous ones,
 * and fetches all its resources together, so that the requests never wait for one another.
 */
final readonly class PokedexReader
{
    public function __construct(
        private PokeApiClient $client,
        private SpeciesMapper $speciesMapper,
        private PokemonMapper $pokemonMapper,
        private FormMapper $formMapper,
        private EvolutionMapper $evolutionMapper,
        private MoveMapper $moveMapper,
        private ReferenceMapper $referenceMapper,
    ) {
    }

    /**
     * @param int|null $limit the number of species to read, from number 1; all of them when null
     */
    public function read(?int $limit, ImportProgress $progress): PokedexData
    {
        ['pokemon-species' => $speciesIds, 'version-group' => $versionGroupIds] = $this->client->ids(['pokemon-species', 'version-group']);

        $species = [];
        $versionGroupOrder = [];
        $stoneIds = [];
        $this->fetch('Species', [
            'pokemon-species' => null === $limit ? $speciesIds : \array_slice($speciesIds, 0, $limit),
            // The games, in release order, to pick the one the moves come from.
            'version-group' => $versionGroupIds,
            'item-category' => [FormTriggers::MEGA_STONES],
        ], $progress, function (string $resource, Payload $payload) use (&$species, &$versionGroupOrder, &$stoneIds): void {
            if ('version-group' === $resource) {
                $versionGroupOrder[$payload->string('name')] = $payload->int('order');
            } elseif ('item-category' === $resource) {
                $stoneIds = array_map(static fn (Payload $item): int => $item->idFromUrl('url'), $payload->list('items'));
            } else {
                $record = $this->speciesMapper->map($payload);
                $species[$record->id] = $record;
            }
        });

        $pokemon = [];
        $evolutions = [];
        $this->fetch('Pokémon', [
            'pokemon' => self::distinct(array_map(static fn (SpeciesRecord $record): array => $record->varietyIds, $species)),
            'evolution-chain' => self::distinct(array_map(static fn (SpeciesRecord $record): array => [$record->evolutionChainId], $species)),
        ], $progress, function (string $resource, Payload $payload) use (&$pokemon, &$evolutions, $versionGroupOrder): void {
            if ('pokemon' === $resource) {
                $record = $this->pokemonMapper->map($payload, $versionGroupOrder);
                $pokemon[$record->id] = $record;
            } else {
                array_push($evolutions, ...$this->evolutionMapper->map($payload));
            }
        });
        // An evolution towards a species out of the limit stays out.
        $evolutions = array_values(array_filter(
            $evolutions,
            static fn (EvolutionRecord $evolution): bool => isset($species[$evolution->fromSpeciesId], $species[$evolution->toSpeciesId]),
        ));

        $evolutionItems = self::distinct(array_map(
            static fn (EvolutionRecord $evolution): array => array_filter([$evolution->itemId, $evolution->heldItemId]),
            $evolutions,
        ));
        $forms = $abilities = $moves = $items = $eggGroups = [];
        $this->fetch('Details', [
            'pokemon-form' => self::distinct(array_map(static fn (PokemonRecord $record): array => [$record->formId], $pokemon)),
            'ability' => self::distinct(array_map(
                static fn (PokemonRecord $record): array => array_map(static fn (PokemonAbilityRecord $ability): int => $ability->abilityId, $record->abilities),
                $pokemon,
            )),
            'move' => self::distinct([
                ...array_map(
                    static fn (PokemonRecord $record): array => array_map(static fn (LearnedMoveRecord $move): int => $move->moveId, $record->moves),
                    $pokemon,
                ),
                array_filter(array_map(static fn (EvolutionRecord $evolution): ?int => $evolution->knownMoveId, $evolutions)),
                FormTriggers::moveIds($pokemon),
            ]),
            // The Mega Stones are all read: their text says which form each one is for.
            'item' => self::distinct([$evolutionItems, $stoneIds, FormTriggers::orbIds($pokemon)]),
            'egg-group' => self::distinct(array_map(static fn (SpeciesRecord $record): array => $record->eggGroupIds, $species)),
        ], $progress, function (string $resource, Payload $payload) use (&$forms, &$abilities, &$moves, &$items, &$eggGroups): void {
            match ($resource) {
                'pokemon-form' => $forms[$payload->int('id')] = $this->formMapper->map($payload),
                'ability' => $abilities[$payload->int('id')] = $this->referenceMapper->ability($payload),
                'move' => $moves[$payload->int('id')] = $this->moveMapper->map($payload),
                'item' => $items[$payload->int('id')] = $this->referenceMapper->item($payload),
                default => $eggGroups[$payload->int('id')] = $this->referenceMapper->eggGroup($payload),
            };
        });

        // Each Mega Stone goes to its form; the stones of the forms left out by the limit are not kept.
        $formItems = FormTriggers::items($pokemon, $species, array_map(
            static fn (ItemRecord $item): array => ['slug' => $item->slug, 'text' => $item->descriptions['en'] ?? ''],
            array_intersect_key($items, array_flip($stoneIds)),
        ));
        $items = array_intersect_key($items, array_flip([...$evolutionItems, ...$formItems]));

        $types = [];
        $this->fetch('Types', [
            'type' => self::distinct([
                ...array_map(static fn (PokemonRecord $record): array => $record->typeIds, $pokemon),
                array_map(static fn (MoveRecord $move): int => $move->typeId, $moves),
            ]),
        ], $progress, function (string $resource, Payload $payload) use (&$types): void {
            $record = $this->referenceMapper->type($payload);
            $types[$record->id] = $record;
        });

        return new PokedexData($species, $pokemon, $forms, $evolutions, $types, $abilities, $moves, $items, $eggGroups, $formItems, FormTriggers::moves($pokemon));
    }

    /**
     * Fetches every resource of one wave, and hands each response to $consume as soon as it arrives.
     *
     * @param array<string, list<int>>       $ids
     * @param Closure(string, Payload): void $consume receives the resource name and its response
     */
    private function fetch(string $step, array $ids, ImportProgress $progress, Closure $consume): void
    {
        $progress->start($step, array_sum(array_map(\count(...), $ids)));
        foreach ($this->client->fetchAll($ids) as $resource => $payload) {
            $consume($resource, $payload);
            $progress->advance();
        }
        $progress->finish();
    }

    /**
     * @param array<array-key, array<array-key, int>> $lists
     *
     * @return list<int> every identifier once, in ascending order
     */
    private static function distinct(array $lists): array
    {
        $ids = array_unique(array_merge([], ...array_map(array_values(...), array_values($lists))));
        sort($ids);

        return $ids;
    }
}
