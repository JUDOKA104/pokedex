<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\EvolutionRecord;

/**
 * Reads "evolution-chain/{id}": the tree of a family, as one record per way to evolve.
 */
final readonly class EvolutionMapper
{
    /** Fields with their own column, or that only describe the PokéAPI entry. */
    private const array NOT_CONDITIONS = ['trigger', 'min_level', 'item', 'held_item', 'known_move', 'version_group', 'is_default'];

    /**
     * @return list<EvolutionRecord>
     */
    public function map(Payload $chain): array
    {
        return $this->evolutions($chain->list('chain.evolves_to'), $chain->idFromUrl('chain.species.url'), $chain->string('chain.species.name'));
    }

    /**
     * @param list<Payload> $children the nodes a species evolves into
     *
     * @return list<EvolutionRecord>
     */
    private function evolutions(array $children, int $fromSpeciesId, string $fromSlug): array
    {
        $evolutions = [];
        foreach ($children as $child) {
            $toSpeciesId = $child->idFromUrl('species.url');
            $toSlug = $child->string('species.name');
            // A form condition that names the default form of the species says nothing: "eevee" for Évoli.
            $defaultForms = ['required_pokemon_form' => $fromSlug, 'evolved_pokemon_form' => $toSlug];
            foreach ($this->currentDetails($child->list('evolution_details')) as $position => $detail) {
                $evolutions[] = new EvolutionRecord(
                    fromSpeciesId: $fromSpeciesId,
                    toSpeciesId: $toSpeciesId,
                    position: $position,
                    trigger: $detail->string('trigger.name'),
                    minLevel: $detail->nullableInt('min_level'),
                    itemId: $detail->nullableIdFromUrl('item.url'),
                    heldItemId: $detail->nullableIdFromUrl('held_item.url'),
                    knownMoveId: $detail->nullableIdFromUrl('known_move.url'),
                    conditions: array_filter(
                        $this->conditions($detail),
                        static fn (mixed $value, string $key): bool => ($defaultForms[$key] ?? null) !== $value,
                        \ARRAY_FILTER_USE_BOTH,
                    ),
                );
            }
            array_push($evolutions, ...$this->evolutions($child->list('evolves_to'), $toSpeciesId, $toSlug));
        }

        return $evolutions;
    }

    /**
     * PokéAPI lists the conditions of each game, and marks the current ones as default.
     *
     * @param list<Payload> $details
     *
     * @return list<Payload>
     */
    private function currentDetails(array $details): array
    {
        $current = array_values(array_filter($details, static fn (Payload $detail): bool => true === $detail->raw('is_default')));

        return [] !== $current ? $current : \array_slice($details, -1);
    }

    /**
     * The conditions that are set, with a resource replaced by its name: {"time_of_day": "night", "location": "eterna-forest"}.
     *
     * @return array<string, bool|int|string|list<string>>
     */
    private function conditions(Payload $detail): array
    {
        $conditions = [];
        foreach (array_diff($detail->keys(), self::NOT_CONDITIONS) as $key) {
            $value = $this->condition($detail->raw($key));
            if (null !== $value) {
                $conditions[$key] = $value;
            }
        }
        ksort($conditions);

        return $conditions;
    }

    /**
     * @return bool|int|string|list<string>|null null when the condition is not set
     */
    private function condition(mixed $value): bool|int|string|array|null
    {
        return match (true) {
            null === $value, false === $value, '' === $value, [] === $value => null,
            \is_bool($value), \is_int($value), \is_string($value) => $value,
            \is_array($value) && \is_string($value['name'] ?? null) => $value['name'],
            \is_array($value) && array_is_list($value) => array_values(array_filter(array_map($this->condition(...), $value), \is_string(...))),
            default => null,
        };
    }
}
