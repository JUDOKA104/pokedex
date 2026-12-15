<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Query\PokedexQuery;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * pokedex:export then pokedex:load, on the Bulbizarre family of tests/Fixtures/PokeApi.
 */
final class PokedexArchiveCommandTest extends KernelTestCase
{
    private Application $application;
    private Connection $connection;
    private string $file;

    protected function setUp(): void
    {
        $this->application = new Application(self::bootKernel());
        $this->connection = self::getContainer()->get(Connection::class);
        $this->file = sys_get_temp_dir().'/pokedex-'.bin2hex(random_bytes(4)).'.gz';
        $this->console('pokeapi:import');
    }

    protected function tearDown(): void
    {
        @unlink($this->file);
        parent::tearDown();
    }

    public function testFillsAnEmptyDatabaseWithTheSamePokedex(): void
    {
        $this->connection->executeStatement("INSERT INTO media_file VALUES ('https://raw.githubusercontent.com/a.png', 'full', '/media/a.full.0123456789.avif', 96, 96)");
        $pokedex = self::getContainer()->get(PokedexQuery::class)->json();
        self::assertStringContainsString('Exported', $this->console('pokedex:export', ['file' => $this->file]));

        $this->connection->executeStatement('TRUNCATE type, egg_group, item, ability, move, species, media_file, dataset CASCADE');
        $display = $this->console('pokedex:load', ['file' => $this->file]);

        self::assertStringContainsString('Loaded', $display);
        self::assertSame($pokedex, self::getContainer()->get(PokedexQuery::class)->json());
        self::assertSame(1, $this->connection->fetchOne('SELECT count(*) FROM media_file'));
        self::assertSame(1, $this->connection->fetchOne('SELECT count(*) FROM dataset'));
    }

    public function testLoadingTheSameDataWritesNothing(): void
    {
        $this->console('pokedex:export', ['file' => $this->file]);

        self::assertStringContainsString('0 rows written or deleted', $this->console('pokedex:load', ['file' => $this->file]));
        self::assertStringContainsString('not empty: nothing loaded', $this->console('pokedex:load', ['file' => $this->file, '--if-empty' => true]));
    }

    public function testLoadsOnlyAnArchiveOfTheSameSchema(): void
    {
        $this->console('pokedex:export', ['file' => $this->file]);
        $lines = gzfile($this->file) ?: [];
        $lines[0] = '{"format":"pokedex-archive/1","schema":"DoctrineMigrations\\\\Version20000101000000"}'."\n";
        file_put_contents($this->file, gzencode(implode('', $lines)));

        $command = new CommandTester($this->application->find('pokedex:load'));

        self::assertSame(Command::FAILURE, $command->execute(['file' => $this->file]));
        self::assertStringContainsString('export it again', $command->getDisplay());
        self::assertSame(Command::FAILURE, $command->execute(['file' => $this->file.'.missing']));
        self::assertStringContainsString('Cannot read', $command->getDisplay());
    }

    /**
     * @param array<string, mixed> $input
     *
     * @return string what the command said
     */
    private function console(string $name, array $input = []): string
    {
        $command = new CommandTester($this->application->find($name));
        $command->execute($input);
        $command->assertCommandIsSuccessful();

        return $command->getDisplay();
    }
}
