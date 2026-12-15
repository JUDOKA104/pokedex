<?php

declare(strict_types=1);

namespace App\Tests\Service\Import;

use App\Service\Import\BulkWriter;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;

/**
 * On the test database, in a transaction rolled back after each test.
 */
final class BulkWriterTest extends KernelTestCase
{
    private Connection $connection;
    private BulkWriter $writer;

    protected function setUp(): void
    {
        $container = self::getContainer();
        $this->connection = $container->get(Connection::class);
        $this->writer = new BulkWriter($this->connection);
    }

    public function testUpsertInsertsThenUpdatesOnlyTheRowsThatDiffer(): void
    {
        self::assertSame(2, $this->writer->upsert('type', ['id'], [self::type(1, 'normal.png'), self::type(2, 'fighting.png')]));
        $before = $this->rowVersions('type');

        $written = $this->writer->upsert('type', ['id'], [self::type(1, 'normal.png'), self::type(2, 'fighting-2.png'), self::type(3, 'flying.png')]);

        self::assertSame(2, $written);
        self::assertSame([1 => 'normal.png', 2 => 'fighting-2.png', 3 => 'flying.png'], $this->column('SELECT id, icon_url FROM type ORDER BY id'));
        $after = $this->rowVersions('type');
        // An unchanged row keeps its physical place: it was not written again.
        self::assertSame($before[1], $after[1]);
        self::assertNotSame($before[2], $after[2]);
    }

    public function testANewWriteOfTheSameRowsWritesNothing(): void
    {
        $rows = [self::type(1, 'normal.png'), self::type(2, null)];
        $this->writer->upsert('type', ['id'], $rows);

        self::assertSame(0, $this->writer->upsert('type', ['id'], $rows));
        self::assertSame(0, $this->writer->replace('type_efficacy', ['attacking_type_id', 'defending_type_id'], 'attacking_type_id', [1], []));
    }

    public function testReplaceMakesTheRowsOfTheScopeExactlyTheGivenOnes(): void
    {
        $this->writer->upsert('type', ['id'], [self::type(1, null), self::type(2, null), self::type(3, null)]);
        $key = ['attacking_type_id', 'defending_type_id'];
        $this->writer->replace('type_efficacy', $key, 'attacking_type_id', [1, 2], [
            self::efficacy(1, 1, 100), self::efficacy(1, 2, 100), self::efficacy(2, 1, 200), self::efficacy(2, 2, 100),
        ]);

        // Type 1: one row changes, one goes. Type 2 is in the scope, without rows: it loses them all.
        $written = $this->writer->replace('type_efficacy', $key, 'attacking_type_id', [1, 2], [self::efficacy(1, 1, 50)]);

        self::assertSame(4, $written);

        self::assertSame(['1/1' => 50], $this->column("SELECT attacking_type_id || '/' || defending_type_id, factor FROM type_efficacy"));
    }

    public function testReplaceLeavesTheRowsOutOfTheScope(): void
    {
        $this->writer->upsert('type', ['id'], [self::type(1, null), self::type(2, null)]);
        $key = ['attacking_type_id', 'defending_type_id'];
        $this->writer->replace('type_efficacy', $key, 'attacking_type_id', [1, 2], [self::efficacy(1, 2, 50), self::efficacy(2, 1, 200)]);

        $this->writer->replace('type_efficacy', $key, 'attacking_type_id', [1], [self::efficacy(1, 2, 0)]);

        self::assertSame(['1/2' => 0, '2/1' => 200], $this->column("SELECT attacking_type_id || '/' || defending_type_id, factor FROM type_efficacy ORDER BY 1"));
    }

    public function testTextsAndNullsSurviveTheCopy(): void
    {
        $description = "Tab\there, a line\nbreak, a back\\slash and \\N, as text.";
        $this->writer->upsert('ability', ['id'], [['id' => 1, 'slug' => 'stench'], ['id' => 2, 'slug' => 'drizzle']]);
        $this->writer->upsert('ability_translation', ['ability_id', 'locale'], [
            ['ability_id' => 1, 'locale' => 'fr', 'name' => 'Puanteur', 'description' => $description],
            ['ability_id' => 2, 'locale' => 'fr', 'name' => 'Crachin', 'description' => null],
        ]);

        self::assertSame([1 => $description, 2 => null], $this->column('SELECT ability_id, description FROM ability_translation ORDER BY 1'));
    }

    /**
     * @return array<string, int|string|null>
     */
    private static function type(int $id, ?string $iconUrl): array
    {
        return ['id' => $id, 'slug' => 'type-'.$id, 'icon_url' => $iconUrl];
    }

    /**
     * @return array<string, int>
     */
    private static function efficacy(int $attacking, int $defending, int $factor): array
    {
        return ['attacking_type_id' => $attacking, 'defending_type_id' => $defending, 'factor' => $factor];
    }

    /**
     * @return array<array-key, mixed> the physical place of each row, by identifier
     */
    private function rowVersions(string $table): array
    {
        return $this->column(\sprintf('SELECT id, ctid::text FROM %s', $table));
    }

    /**
     * @return array<array-key, mixed> the second column, by the first
     */
    private function column(string $sql): array
    {
        return $this->connection->fetchAllKeyValue($sql);
    }
}
