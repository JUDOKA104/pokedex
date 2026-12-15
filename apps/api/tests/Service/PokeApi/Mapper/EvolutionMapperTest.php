<?php

declare(strict_types=1);

namespace App\Tests\Service\PokeApi\Mapper;

use App\Service\PokeApi\Mapper\EvolutionMapper;
use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\EvolutionRecord;
use App\Tests\Fixtures\PokeApiFixtures;
use PHPUnit\Framework\TestCase;

final class EvolutionMapperTest extends TestCase
{
    public function testReadsTheWholeChain(): void
    {
        $evolutions = new EvolutionMapper()->map(PokeApiFixtures::payload('evolution-chain/1'));

        self::assertEquals([
            new EvolutionRecord(1, 2, 0, 'level-up', 16, null, null, null, []),
            new EvolutionRecord(2, 3, 0, 'level-up', 32, null, null, null, []),
        ], $evolutions);
    }

    public function testKeepsTheCurrentConditionsAndTheRareOnesAsData(): void
    {
        $chain = new Payload(['chain' => [
            'species' => self::species(133, 'eevee'),
            'evolves_to' => [[
                'species' => self::species(197, 'umbreon'),
                'evolves_to' => [],
                'evolution_details' => [
                    // An older game, replaced by the default entry.
                    self::detail(['is_default' => false, 'min_happiness' => 220]),
                    self::detail([
                        'is_default' => true,
                        'min_happiness' => 160,
                        'time_of_day' => 'night',
                        'needs_overworld_rain' => false,
                        'relative_physical_stats' => 0,
                        'held_item' => ['name' => 'moon-stone', 'url' => 'https://pokeapi.co/api/v2/item/81/'],
                        // The species' own default form: no condition at all.
                        'required_pokemon_form' => ['name' => 'eevee', 'url' => 'https://pokeapi.co/api/v2/pokemon-form/133/'],
                        'allowed_natures' => [['name' => 'calm', 'url' => 'https://pokeapi.co/api/v2/nature/20/']],
                    ]),
                ],
            ]],
        ]], 'test');

        [$umbreon] = new EvolutionMapper()->map($chain);

        self::assertSame([133, 197, 0], [$umbreon->fromSpeciesId, $umbreon->toSpeciesId, $umbreon->position]);
        self::assertSame(81, $umbreon->heldItemId);
        self::assertSame(
            ['allowed_natures' => ['calm'], 'min_happiness' => 160, 'relative_physical_stats' => 0, 'time_of_day' => 'night'],
            $umbreon->conditions,
        );
    }

    /**
     * @return array{name: string, url: string}
     */
    private static function species(int $id, string $slug): array
    {
        return ['name' => $slug, 'url' => \sprintf('https://pokeapi.co/api/v2/pokemon-species/%d/', $id)];
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function detail(array $fields): array
    {
        return ['trigger' => ['name' => 'level-up'], 'min_level' => null, 'item' => null, 'known_move' => null, 'held_item' => null, ...$fields];
    }
}
