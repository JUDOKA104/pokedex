<?php

declare(strict_types=1);

namespace App\Service\Archive;

use App\Service\Import\BulkWriter;
use App\Service\Import\DatasetVersion;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\TransactionIsolationLevel;
use InvalidArgumentException;
use LogicException;
use Pdo\Pgsql;
use RuntimeException;

/**
 * The Pokédex in one compressed file, to fill a database without PokéAPI: the production image carries
 * one, loaded at its first start (see docs/architecture.md).
 *
 * The file holds a header line in JSON, then each table: a line in JSON (name, columns, number of rows),
 * then its rows in the COPY text format of PostgreSQL. An archive is loaded only by the schema that wrote
 * it: the same last migration. Loading merges like the import: only what differs is written, and the
 * teams of the accounts keep their Pokémon.
 */
final readonly class PokedexArchive
{
    private const string FORMAT = 'pokedex-archive/1';

    /** The tables of the Pokédex, in the order of their foreign keys. The accounts and teams are not part of it. */
    private const array TABLES = [
        'type', 'type_translation', 'type_efficacy',
        'egg_group', 'egg_group_translation',
        'item', 'item_translation',
        'ability', 'ability_translation',
        'move', 'move_translation',
        'species', 'species_translation', 'species_egg_group',
        'pokemon', 'pokemon_translation', 'pokemon_ability', 'pokemon_move',
        'evolution',
        'media_file',
    ];

    public function __construct(
        private Connection $connection,
        private BulkWriter $writer,
        private DatasetVersion $version,
    ) {
    }

    /**
     * @return array<string, int> rows by table
     */
    public function export(string $file): array
    {
        $part = $file.'.part';
        $directory = \dirname($file);
        if (!is_dir($directory) && !mkdir($directory, recursive: true) && !is_dir($directory)) {
            throw new RuntimeException(\sprintf('Cannot create %s.', $directory));
        }
        $archive = gzopen($part, 'wb9') ?: throw new RuntimeException(\sprintf('Cannot write %s.', $part));

        // One snapshot for every table, even if an import runs meanwhile.
        $isolation = $this->connection->getTransactionIsolation();
        $this->connection->setTransactionIsolation(TransactionIsolationLevel::REPEATABLE_READ);
        try {
            $counts = $this->connection->transactional(fn (): array => $this->writeTables($archive));
        } finally {
            $this->connection->setTransactionIsolation($isolation);
        }
        gzclose($archive);
        // Renamed once complete: a reader never sees half an archive.
        rename($part, $file);

        return $counts;
    }

    /**
     * @return int the number of rows written or deleted
     *
     * @throws InvalidArgumentException when the file is not an archive of this schema
     */
    public function load(string $file): int
    {
        $archive = @gzopen($file, 'rb') ?: throw new InvalidArgumentException(\sprintf('Cannot read %s.', $file));
        try {
            $header = self::readJson($archive);
            if (self::FORMAT !== ($header['format'] ?? null)) {
                throw new InvalidArgumentException('Not an archive of the Pokédex.');
            }
            if ($this->schemaVersion() !== ($header['schema'] ?? null)) {
                throw new InvalidArgumentException(\sprintf('The archive was written by the schema %s, the database has %s: export it again.', json_encode($header['schema'] ?? null), $this->schemaVersion()));
            }

            return $this->connection->transactional(fn (): int => $this->merge($archive));
        } finally {
            gzclose($archive);
        }
    }

    public function isPokedexEmpty(): bool
    {
        return false === $this->connection->fetchOne('SELECT EXISTS (SELECT FROM species)');
    }

    /**
     * @param resource $archive
     *
     * @return array<string, int> rows by table
     */
    private function writeTables($archive): array
    {
        self::write($archive, self::json(['format' => self::FORMAT, 'schema' => $this->schemaVersion()]));
        $counts = [];
        foreach (self::TABLES as $table) {
            $columns = $this->columns($table);
            $rows = $this->pgsql()->copyToArray($table, fields: implode(', ', $columns)) ?: [];
            self::write($archive, self::json(['table' => $table, 'columns' => $columns, 'rows' => \count($rows)]));
            foreach ($rows as $row) {
                \is_string($row) || throw new LogicException('COPY gives lines of text.');
                self::write($archive, rtrim($row, "\n")."\n");
            }
            $counts[$table] = \count($rows);
        }

        return $counts;
    }

    /**
     * Stages every table, then merges them in the order of their foreign keys, and deletes in the reverse order.
     *
     * @param resource $archive
     */
    private function merge($archive): int
    {
        $staged = [];
        foreach (self::TABLES as $table) {
            $section = self::readJson($archive);
            $columns = $this->columns($table);
            $rows = $section['rows'] ?? null;
            if ($table !== ($section['table'] ?? null) || $columns !== ($section['columns'] ?? null) || !\is_int($rows) || $rows < 0) {
                throw new InvalidArgumentException(\sprintf('The archive does not hold the table %s as the database has it.', $table));
            }
            $lines = [];
            for ($row = 0; $row < $rows; ++$row) {
                $line = gzgets($archive);
                if (false === $line) {
                    throw new InvalidArgumentException(\sprintf('The archive ends within the table %s.', $table));
                }
                $lines[] = rtrim($line, "\n");
            }
            $staged[$table] = [$columns, $this->writer->stageLines($table, $columns, $lines)];
        }

        $changes = 0;
        foreach ($staged as $table => [$columns, $staging]) {
            $changes += $this->writer->mergeStaged($table, $this->primaryKey($table), $columns, $staging);
        }
        foreach (array_reverse($staged, true) as $table => [, $staging]) {
            $changes += $this->writer->deleteUnstaged($table, $this->primaryKey($table), $staging);
        }
        if ($changes > 0) {
            $this->version->bump(DatasetVersion::POKEDEX);
        }

        return $changes;
    }

    private function schemaVersion(): string
    {
        $version = $this->connection->fetchOne('SELECT max(version) FROM doctrine_migration_versions');

        return \is_string($version) ? $version : throw new LogicException('The database has no migration.');
    }

    /**
     * @return list<string>
     */
    private function columns(string $table): array
    {
        return self::names($this->connection->fetchFirstColumn(
            'SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ? ORDER BY ordinal_position',
            [$table],
        ));
    }

    /**
     * @return list<string>
     */
    private function primaryKey(string $table): array
    {
        return self::names($this->connection->fetchFirstColumn(
            'SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
             WHERE i.indrelid = ?::regclass AND i.indisprimary ORDER BY array_position(i.indkey::int2[], a.attnum)',
            [$table],
        ));
    }

    /**
     * @param list<mixed> $names
     *
     * @return list<string>
     */
    private static function names(array $names): array
    {
        return array_map(static fn (mixed $name): string => \is_string($name) ? $name : throw new LogicException('A column has a name.'), $names);
    }

    private function pgsql(): Pgsql
    {
        $connection = $this->connection->getNativeConnection();

        return $connection instanceof Pgsql ? $connection : throw new LogicException('The archive needs the pdo_pgsql driver.');
    }

    /**
     * @param resource $archive
     *
     * @return array<mixed>
     */
    private static function readJson($archive): array
    {
        $line = gzgets($archive);
        $data = false === $line ? null : json_decode($line, true);

        return \is_array($data) ? $data : throw new InvalidArgumentException('The archive is not valid.');
    }

    /**
     * @param array<string, mixed> $data
     */
    private static function json(array $data): string
    {
        return json_encode($data, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_SLASHES)."\n";
    }

    /**
     * @param resource $archive
     */
    private static function write($archive, string $data): void
    {
        if (false === gzwrite($archive, $data)) {
            throw new RuntimeException('Cannot write the archive.');
        }
    }
}
