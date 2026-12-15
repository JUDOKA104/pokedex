<?php

declare(strict_types=1);

namespace App\Tests\Service\PokeApi\Mapper;

use App\Service\PokeApi\Mapper\Localizer;
use App\Service\PokeApi\Mapper\SpeciesMapper;
use App\Service\PokeApi\Payload;
use App\Tests\Fixtures\PokeApiFixtures;
use PHPUnit\Framework\TestCase;

final class SpeciesMapperTest extends TestCase
{
    public function testReadsASpecies(): void
    {
        $species = new SpeciesMapper(new Localizer())->map(PokeApiFixtures::payload('pokemon-species/3'));

        self::assertSame(3, $species->id);
        self::assertSame('venusaur', $species->slug);
        self::assertSame(['fr' => 'Florizarre', 'en' => 'Venusaur'], $species->names);
        self::assertSame(['fr' => 'Pokémon Graine', 'en' => 'Seed Pokémon'], $species->genera);
        self::assertStringStartsWith('Le parfum de sa fleur', (string) $species->descriptions['fr']);
        self::assertStringStartsWith('After a rainy day', (string) $species->descriptions['en']);
        self::assertSame(1, $species->generation);
        self::assertSame('green', $species->color);
        self::assertSame('medium-slow', $species->growthRate);
        self::assertSame(1, $species->genderRate);
        self::assertSame(45, $species->captureRate);
        self::assertFalse($species->isLegendary);
        self::assertSame(1, $species->evolutionChainId);
        self::assertSame([1, 7], $species->eggGroupIds);
        self::assertSame([3, 10033, 10195], $species->varietyIds);
    }

    public function testAGenderlessSpeciesHasNoGenderRate(): void
    {
        $data = PokeApiFixtures::data('pokemon-species/1');
        $data['gender_rate'] = -1;

        self::assertNull(new SpeciesMapper(new Localizer())->map(new Payload($data, 'test'))->genderRate);
    }
}
