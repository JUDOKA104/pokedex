<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Entity\EggGroup;
use App\Entity\Pokemon;
use App\Entity\PokemonAbility;
use App\Entity\Species;
use App\Enum\FormKind;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * Imports the copy of PokéAPI in tests/Fixtures/PokeApi: the Bulbizarre family.
 */
final class ImportPokedexCommandTest extends KernelTestCase
{
    private const array TABLES = [
        'species', 'pokemon', 'type', 'ability', 'move', 'item', 'egg_group',
        'pokemon_move', 'pokemon_ability', 'species_egg_group', 'type_efficacy', 'evolution',
    ];

    private CommandTester $command;

    protected function setUp(): void
    {
        $this->command = new CommandTester(new Application(self::bootKernel())->find('pokeapi:import'));
    }

    public function testImportsTheSpeciesWithTheirFormsAndEverythingTheyReferTo(): void
    {
        $this->command->execute([]);

        $this->command->assertCommandIsSuccessful();
        self::assertSame([
            'species' => 3, 'pokemon' => 5, 'type' => 3, 'ability' => 3, 'move' => 3, 'item' => 0, 'egg_group' => 2,
            'pokemon_move' => 12, 'pokemon_ability' => 9, 'species_egg_group' => 6, 'type_efficacy' => 9, 'evolution' => 2,
        ], $this->rowCounts());
        self::assertMatchesRegularExpression('/Moves learnt\s+12/', $this->command->getDisplay());

        $venusaur = $this->entity(Species::class, 3);
        self::assertSame(['Florizarre', 'Pokémon Graine'], [$venusaur->name, $venusaur->genus]);
        self::assertSame(['Monstrueux', 'Végétal'], array_map(static fn (EggGroup $group): string => $group->name, $venusaur->eggGroups->getValues()));
        self::assertSame(
            [['Florizarre', FormKind::Default], ['Méga-Florizarre', FormKind::Mega], ['Florizarre Gigamax', FormKind::Gigantamax]],
            array_map(static fn (Pokemon $form): array => [$form->name, $form->formKind], $venusaur->varieties->getValues()),
        );
    }

    public function testAPokemonKnowsItsTypesAbilitiesMovesAndImages(): void
    {
        $this->command->execute([]);

        $venusaur = $this->entity(Pokemon::class, 3);
        self::assertSame(['Plante', 'Poison'], [$venusaur->primaryType->name, $venusaur->secondaryType?->name]);
        self::assertSame(
            [['Engrais', false], ['Chlorophylle', true]],
            array_map(static fn (PokemonAbility $ability): array => [$ability->ability->name, $ability->isHidden], $venusaur->abilities->getValues()),
        );
        self::assertSame('scarlet-violet', $venusaur->movesVersionGroup);
        self::assertCount(3, $venusaur->moves);
        self::assertStringEndsWith('/other/showdown/3.gif', (string) $venusaur->sprites->animated);

        $gigantamax = $this->entity(Pokemon::class, 10195);
        self::assertSame(['Forme Gigamax', true], [$gigantamax->formName, $gigantamax->isBattleOnly]);
        self::assertCount(0, $gigantamax->moves);
    }

    public function testComputesTheTypeChartAndTheEvolutions(): void
    {
        $this->command->execute([]);

        $connection = self::getContainer()->get(Connection::class);
        // Plante against Poison: half the damage. Normal against Plante: 100 %, as PokéAPI lists nothing.
        self::assertSame(50, $connection->fetchOne('SELECT factor FROM type_efficacy WHERE attacking_type_id = 12 AND defending_type_id = 4'));
        self::assertSame(100, $connection->fetchOne('SELECT factor FROM type_efficacy WHERE attacking_type_id = 1 AND defending_type_id = 12'));
        self::assertSame(
            [['from_species_id' => 1, 'to_species_id' => 2, 'min_level' => 16], ['from_species_id' => 2, 'to_species_id' => 3, 'min_level' => 32]],
            $connection->fetchAllAssociative('SELECT from_species_id, to_species_id, min_level FROM evolution ORDER BY 1'),
        );
    }

    public function testRunningItAgainChangesNothing(): void
    {
        $this->command->execute([]);
        $counts = $this->rowCounts();

        $this->command->execute([]);

        $this->command->assertCommandIsSuccessful();
        self::assertSame($counts, $this->rowCounts());
    }

    public function testLimitImportsTheFirstSpeciesOnly(): void
    {
        $this->command->execute(['--limit' => '1']);

        $this->command->assertCommandIsSuccessful();
        $counts = $this->rowCounts();
        self::assertSame([1, 1], [$counts['species'], $counts['pokemon']]);
        // Herbizarre is not imported: no evolution towards it.
        self::assertSame(0, $counts['evolution']);
    }

    public function testLimitMustBePositive(): void
    {
        self::assertSame(Command::INVALID, $this->command->execute(['--limit' => '0']));
        self::assertStringContainsString('The limit must be a positive number.', $this->command->getDisplay());
    }

    /**
     * @return array<string, int> rows by table
     */
    private function rowCounts(): array
    {
        $connection = self::getContainer()->get(Connection::class);
        $counts = [];
        foreach (self::TABLES as $table) {
            $count = $connection->fetchOne(\sprintf('SELECT count(*) FROM %s', $table));
            $counts[$table] = \is_int($count) ? $count : self::fail(\sprintf('No count for %s.', $table));
        }

        return $counts;
    }

    /**
     * Reads from the database, not from the identity map.
     *
     * @template T of object
     *
     * @param class-string<T> $class
     *
     * @return T
     */
    private function entity(string $class, int $id): object
    {
        $manager = self::getContainer()->get(EntityManagerInterface::class);
        $manager->clear();

        return $manager->find($class, $id) ?? self::fail(\sprintf('No %s %d.', $class, $id));
    }
}
