<?php

declare(strict_types=1);

namespace App\Tests\Service\Import;

use App\Service\Import\FormTriggers;
use App\Service\PokeApi\Mapper\Localizer;
use App\Service\PokeApi\Mapper\PokemonMapper;
use App\Service\PokeApi\Mapper\SpeciesMapper;
use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\PokemonRecord;
use App\Service\PokeApi\Record\SpeciesRecord;
use App\Tests\Fixtures\PokeApiFixtures;
use PHPUnit\Framework\TestCase;

final class FormTriggersTest extends TestCase
{
    private const string TEXT = 'One of a variety of mysterious Mega Stones. Have Venusaur hold it, and this stone will enable it to Mega Evolve during battle.';

    public function testAStoneGoesToTheMegaEvolutionOfThePokemonItNames(): void
    {
        $forms = $this->forms(['venusaur', 'venusaur-mega', 'venusaur-gmax']);

        self::assertSame([2 => 698], FormTriggers::items($forms, $this->species(), [
            699 => ['slug' => 'charizardite-x', 'text' => str_replace('Venusaur', 'Charizard', self::TEXT)],
            698 => ['slug' => 'venusaurite', 'text' => self::TEXT],
        ]));
    }

    public function testTheLetterOfTheStoneGivesTheForm(): void
    {
        $forms = $this->forms(['venusaur-mega-x', 'venusaur-mega-y', 'venusaur-mega']);

        self::assertSame([1 => 11, 2 => 12, 3 => 10], FormTriggers::items($forms, $this->species(), [
            10 => ['slug' => 'venusaurite', 'text' => self::TEXT],
            11 => ['slug' => 'venusaurite-x', 'text' => self::TEXT],
            12 => ['slug' => 'venusaurite-y', 'text' => self::TEXT],
        ]));
    }

    public function testTheOrbsAndDragonAscentAreNamed(): void
    {
        $forms = $this->forms(['groudon-primal', 'kyogre-primal', 'rayquaza-mega']);

        self::assertSame([1 => 467, 2 => 468], FormTriggers::items($forms, [], []));
        self::assertSame([3 => 620], FormTriggers::moves($forms));
        self::assertSame([467, 468], FormTriggers::orbIds($forms));
        self::assertSame([620], FormTriggers::moveIds($forms));
    }

    /**
     * Méga-Florizarre under other names: only the identifier, the species and the slug matter here.
     *
     * @param list<string> $slugs
     *
     * @return array<int, PokemonRecord>
     */
    private function forms(array $slugs): array
    {
        $forms = [];
        foreach ($slugs as $index => $slug) {
            $data = PokeApiFixtures::data('pokemon/10033');
            $data['id'] = $index + 1;
            $data['name'] = $slug;
            $forms[$index + 1] = new PokemonMapper()->map(new Payload($data, 'test'), []);
        }

        return $forms;
    }

    /**
     * @return array<int, SpeciesRecord>
     */
    private function species(): array
    {
        return [3 => new SpeciesMapper(new Localizer())->map(PokeApiFixtures::payload('pokemon-species/3'))];
    }
}
