<?php

declare(strict_types=1);

namespace App\Tests\Service\PokeApi\Mapper;

use App\Enum\LearnMethod;
use App\Service\PokeApi\Mapper\PokemonMapper;
use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\LearnedMoveRecord;
use App\Service\PokeApi\Record\PokemonAbilityRecord;
use App\Service\PokeApi\Record\PokemonRecord;
use App\Tests\Fixtures\PokeApiFixtures;
use PHPUnit\Framework\TestCase;

final class PokemonMapperTest extends TestCase
{
    /** The release order of the games of the fixtures, as PokéAPI gives it. */
    private const array VERSION_GROUP_ORDER = ['blue-japan' => 2, 'sun-moon' => 19, 'sword-shield' => 20, 'scarlet-violet' => 27, 'champions' => 32];

    public function testReadsAPokemon(): void
    {
        $venusaur = $this->map(PokeApiFixtures::payload('pokemon/3'));

        self::assertSame(3, $venusaur->speciesId);
        self::assertSame(3, $venusaur->formId);
        self::assertTrue($venusaur->isDefault);
        self::assertSame([20, 1000], [$venusaur->height, $venusaur->weight]);
        self::assertSame(525, $venusaur->stats->total());
        self::assertSame([2, 1], [$venusaur->effort->specialAttack, $venusaur->effort->specialDefense]);
        self::assertSame([12, 4], $venusaur->typeIds);
        self::assertEquals([new PokemonAbilityRecord(65, 1, false), new PokemonAbilityRecord(34, 3, true)], $venusaur->abilities);
        self::assertStringEndsWith('/other/showdown/3.gif', (string) $venusaur->sprites->animated);
        self::assertStringEndsWith('/other/official-artwork/3.png', (string) $venusaur->sprites->artwork);
        self::assertStringEndsWith('.ogg', (string) $venusaur->cryUrl);
    }

    public function testTakesTheMovesOfScarletAndVioletFirst(): void
    {
        $bulbasaur = $this->map(PokeApiFixtures::payload('pokemon/1'));

        self::assertSame('scarlet-violet', $bulbasaur->movesVersionGroup);
        self::assertSame(['razor-leaf' => 12, 'tackle' => 1, 'vine-whip' => 3], $this->levels($bulbasaur));
    }

    public function testElseTakesTheMovesOfTheLatestGameNotTheHighestIdentifier(): void
    {
        // Scarlet and Violet renamed to a game of unknown order: the learnsets of the other games are left.
        $json = str_replace('"scarlet-violet"', '"a-future-game"', json_encode(PokeApiFixtures::data('pokemon/1'), \JSON_THROW_ON_ERROR));
        $data = json_decode($json, true, flags: \JSON_THROW_ON_ERROR);

        // blue-japan has identifier 29, sword-shield 20: the order makes the difference.
        self::assertSame('sword-shield', $this->map(new Payload(\is_array($data) ? $data : [], 'test'))->movesVersionGroup);
    }

    public function testKeepsTheLowestLevelOfAMoveLearntTwice(): void
    {
        // Méga-Florizarre learns Fouet Lianes at levels 1 and 9 in Sun and Moon.
        $mega = $this->map(PokeApiFixtures::payload('pokemon/10033'));

        self::assertSame('sun-moon', $mega->movesVersionGroup);
        self::assertSame(1, $this->levels($mega)['vine-whip']);
        self::assertEquals([new PokemonAbilityRecord(47, 1, false)], $mega->abilities);
    }

    public function testAPokemonWithoutMovesHasNoGame(): void
    {
        $gigantamax = $this->map(PokeApiFixtures::payload('pokemon/10195'));

        self::assertNull($gigantamax->movesVersionGroup);
        self::assertSame([], $gigantamax->moves);
    }

    private function map(Payload $payload): PokemonRecord
    {
        return new PokemonMapper()->map($payload, self::VERSION_GROUP_ORDER);
    }

    /**
     * @return array<string, int> level by move, all learnt by level-up in the fixtures
     */
    private function levels(PokemonRecord $pokemon): array
    {
        $slugs = [22 => 'vine-whip', 33 => 'tackle', 75 => 'razor-leaf'];
        $levels = [];
        foreach ($pokemon->moves as $move) {
            self::assertInstanceOf(LearnedMoveRecord::class, $move);
            self::assertSame(LearnMethod::LevelUp, $move->method);
            $levels[$slugs[$move->moveId]] = $move->level;
        }
        ksort($levels);

        return $levels;
    }
}
