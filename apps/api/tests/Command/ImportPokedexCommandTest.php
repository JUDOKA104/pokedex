<?php

declare(strict_types=1);

namespace App\Tests\Command;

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
        'species_translation', 'pokemon_translation', 'type_translation', 'ability_translation',
        'move_translation', 'item_translation', 'egg_group_translation', 'dataset',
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
            'species' => 3, 'pokemon' => 5, 'type' => 3, 'ability' => 3, 'move' => 3, 'item' => 1, 'egg_group' => 2,
            'pokemon_move' => 12, 'pokemon_ability' => 9, 'species_egg_group' => 6, 'type_efficacy' => 9, 'evolution' => 2,
            // One row of texts per language of the site.
            'species_translation' => 6, 'pokemon_translation' => 10, 'type_translation' => 6, 'ability_translation' => 6,
            'move_translation' => 6, 'item_translation' => 2, 'egg_group_translation' => 4, 'dataset' => 1,
        ], $this->rowCounts());
        self::assertMatchesRegularExpression('/Moves learnt\s+12/', $this->command->getDisplay());

        // Its text names Venusaur: Venusaurite goes to Mega Venusaur. Charizardite X has no form here, and is left out.
        self::assertSame([[10033, 'venusaurite']], $this->rows('SELECT p.id, i.slug FROM pokemon p JOIN item i ON i.id = p.form_item_id'));

        self::assertSame(
            [['fr', 'Florizarre', 'Pokémon Graine'], ['en', 'Venusaur', 'Seed Pokémon']],
            $this->rows('SELECT locale, name, genus FROM species_translation WHERE species_id = 3 ORDER BY locale DESC'),
        );
        self::assertSame(
            [['Monstrueux'], ['Végétal']],
            $this->rows("SELECT name FROM egg_group_translation WHERE locale = 'fr' ORDER BY egg_group_id"),
        );
        $venusaur = $this->entity(Species::class, 3);
        self::assertSame(
            [FormKind::Default, FormKind::Mega, FormKind::Gigantamax],
            array_map(static fn (Pokemon $form): FormKind => $form->formKind, $venusaur->varieties->getValues()),
        );
        self::assertSame(
            [['Florizarre', 'Venusaur'], ['Méga-Florizarre', 'Mega Venusaur'], ['Florizarre Gigamax', 'Gigantamax Venusaur']],
            $this->rows("SELECT f.name, e.name FROM pokemon_translation f JOIN pokemon_translation e ON e.pokemon_id = f.pokemon_id AND e.locale = 'en' WHERE f.locale = 'fr' AND f.pokemon_id IN (3, 10033, 10195) ORDER BY f.pokemon_id"),
        );
    }

    public function testAPokemonKnowsItsTypesAbilitiesMovesAndImages(): void
    {
        $this->command->execute([]);

        $venusaur = $this->entity(Pokemon::class, 3);
        self::assertSame(['grass', 'poison'], [$venusaur->primaryType->slug, $venusaur->secondaryType?->slug]);
        self::assertSame(
            [['overgrow', false], ['chlorophyll', true]],
            array_map(static fn (PokemonAbility $ability): array => [$ability->ability->slug, $ability->isHidden], $venusaur->abilities->getValues()),
        );
        self::assertSame('scarlet-violet', $venusaur->movesVersionGroup);
        self::assertCount(3, $venusaur->moves);
        self::assertStringEndsWith('/other/showdown/3.gif', (string) $venusaur->sprites->animated);

        $gigantamax = $this->entity(Pokemon::class, 10195);
        self::assertTrue($gigantamax->isBattleOnly);
        self::assertSame([['Forme Gigamax'], ['Gigantamax Form']], $this->rows('SELECT form_name FROM pokemon_translation WHERE pokemon_id = 10195 ORDER BY locale DESC'));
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
        $connection = self::getContainer()->get(Connection::class);
        $connection->executeStatement("UPDATE dataset SET updated_at = '2000-01-01'");

        $this->command->execute([]);

        $this->command->assertCommandIsSuccessful();
        self::assertSame($counts, $this->rowCounts());
        // Nothing changed: the version of the Pokédex, and the cache keys of the API, stay the same.
        self::assertSame('2000-01-01 00:00:00+00', $connection->fetchOne("SELECT updated_at AT TIME ZONE 'UTC' || '+00' FROM dataset"));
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

    public function testIfEmptyImportsOnlyIntoAnEmptyPokedex(): void
    {
        $this->command->execute(['--if-empty' => true, '--limit' => '1']);
        self::assertSame(1, $this->rowCounts()['species']);

        $this->command->execute(['--if-empty' => true]);

        $this->command->assertCommandIsSuccessful();
        self::assertStringContainsString('not empty: nothing imported', $this->command->getDisplay());
        self::assertSame(1, $this->rowCounts()['species']);
    }

    public function testLimitMustBePositive(): void
    {
        self::assertSame(Command::INVALID, $this->command->execute(['--limit' => '0']));
        self::assertStringContainsString('The limit must be a positive number.', $this->command->getDisplay());
    }

    /**
     * @return list<list<mixed>>
     */
    private function rows(string $sql): array
    {
        return self::getContainer()->get(Connection::class)->fetchAllNumeric($sql);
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
