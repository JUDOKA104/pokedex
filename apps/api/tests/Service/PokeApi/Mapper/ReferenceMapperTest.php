<?php

declare(strict_types=1);

namespace App\Tests\Service\PokeApi\Mapper;

use App\Enum\DamageClass;
use App\Service\PokeApi\Mapper\FormMapper;
use App\Service\PokeApi\Mapper\Localizer;
use App\Service\PokeApi\Mapper\MoveMapper;
use App\Service\PokeApi\Mapper\ReferenceMapper;
use App\Tests\Fixtures\PokeApiFixtures;
use PHPUnit\Framework\TestCase;

/**
 * The resources the Pokémon refer to: types, abilities, egg groups, moves and forms.
 */
final class ReferenceMapperTest extends TestCase
{
    public function testReadsATypeWithItsDamage(): void
    {
        $grass = new ReferenceMapper(new Localizer())->type(PokeApiFixtures::payload('type/12'));

        self::assertSame(['grass', ['fr' => 'Plante', 'en' => 'Grass']], [$grass->slug, $grass->names]);
        self::assertStringEndsWith('/scarlet-violet/small/12.png', (string) $grass->iconUrl);
        // Against Eau (11): double, against Feu (10): half. Normal (1) is not listed: 100 %.
        self::assertSame([200, 50], [$grass->damageTo[11], $grass->damageTo[10]]);
        self::assertArrayNotHasKey(1, $grass->damageTo);
    }

    public function testReadsAnAbilityAndAnEggGroup(): void
    {
        $mapper = new ReferenceMapper(new Localizer());
        $chlorophyll = $mapper->ability(PokeApiFixtures::payload('ability/34'));

        self::assertSame(['fr' => 'Chlorophylle', 'en' => 'Chlorophyll'], $chlorophyll->names);
        self::assertStringStartsWith('Augmente la Vitesse', (string) $chlorophyll->descriptions['fr']);
        self::assertSame(['fr' => 'Végétal', 'en' => 'Grass'], $mapper->eggGroup(PokeApiFixtures::payload('egg-group/7'))->names);
    }

    public function testReadsAMove(): void
    {
        $vineWhip = new MoveMapper(new Localizer())->map(PokeApiFixtures::payload('move/22'));

        self::assertSame([['fr' => 'Fouet Lianes', 'en' => 'Vine Whip'], 12, DamageClass::Physical], [$vineWhip->names, $vineWhip->typeId, $vineWhip->damageClass]);
        self::assertSame([45, 100, 25, 0, 1], [$vineWhip->power, $vineWhip->accuracy, $vineWhip->pp, $vineWhip->priority, $vineWhip->generation]);
    }

    public function testReadsTheNamesOfAForm(): void
    {
        $mapper = new FormMapper(new Localizer());
        $mega = $mapper->map(PokeApiFixtures::payload('pokemon-form/10133'));
        $gigantamax = $mapper->map(PokeApiFixtures::payload('pokemon-form/10364'));

        self::assertSame([['fr' => 'Méga-Florizarre', 'en' => 'Mega Venusaur'], true, true], [$mega->names, $mega->isMega, $mega->isBattleOnly]);
        self::assertSame(['Florizarre Gigamax', 'Forme Gigamax'], [$gigantamax->names['fr'], $gigantamax->formNames['fr']]);
        self::assertSame(['fr' => null, 'en' => null], $mapper->map(PokeApiFixtures::payload('pokemon-form/3'))->names);
    }
}
