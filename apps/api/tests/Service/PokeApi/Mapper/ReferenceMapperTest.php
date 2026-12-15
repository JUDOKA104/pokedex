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

        self::assertSame(['grass', 'Plante'], [$grass->slug, $grass->name]);
        self::assertStringEndsWith('/scarlet-violet/small/12.png', (string) $grass->iconUrl);
        // Against Eau (11): double, against Feu (10): half. Normal (1) is not listed: 100 %.
        self::assertSame([200, 50], [$grass->damageTo[11], $grass->damageTo[10]]);
        self::assertArrayNotHasKey(1, $grass->damageTo);
    }

    public function testReadsAnAbilityAndAnEggGroup(): void
    {
        $mapper = new ReferenceMapper(new Localizer());
        $chlorophyll = $mapper->ability(PokeApiFixtures::payload('ability/34'));

        self::assertSame('Chlorophylle', $chlorophyll->name);
        self::assertStringStartsWith('Augmente la Vitesse', (string) $chlorophyll->description);
        self::assertSame('Végétal', $mapper->eggGroup(PokeApiFixtures::payload('egg-group/7'))->name);
    }

    public function testReadsAMove(): void
    {
        $vineWhip = new MoveMapper(new Localizer())->map(PokeApiFixtures::payload('move/22'));

        self::assertSame(['Fouet Lianes', 12, DamageClass::Physical], [$vineWhip->name, $vineWhip->typeId, $vineWhip->damageClass]);
        self::assertSame([45, 100, 25, 0, 1], [$vineWhip->power, $vineWhip->accuracy, $vineWhip->pp, $vineWhip->priority, $vineWhip->generation]);
    }

    public function testReadsTheNamesOfAForm(): void
    {
        $mapper = new FormMapper(new Localizer());
        $mega = $mapper->map(PokeApiFixtures::payload('pokemon-form/10133'));
        $gigantamax = $mapper->map(PokeApiFixtures::payload('pokemon-form/10364'));

        self::assertSame(['Méga-Florizarre', true, true], [$mega->name, $mega->isMega, $mega->isBattleOnly]);
        self::assertSame(['Florizarre Gigamax', 'Forme Gigamax'], [$gigantamax->name, $gigantamax->formName]);
        self::assertNull($mapper->map(PokeApiFixtures::payload('pokemon-form/3'))->name);
    }
}
