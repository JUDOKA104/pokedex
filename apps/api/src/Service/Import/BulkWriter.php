<?php

declare(strict_types=1);

namespace App\Service\Import;

use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;
use LogicException;
use Pdo\Pgsql;

/**
 * Brings a PostgreSQL table in line with a set of rows, touching only the rows that differ.
 *
 * The rows are first loaded with COPY into a temporary table, which has no index or foreign key to check,
 * then merged with one statement. An unchanged row is neither rewritten nor checked again: a new import
 * of the same data writes nothing. Call it inside a transaction.
 */
final readonly class BulkWriter
{
    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * Inserts the rows, and updates the existing ones with the same key when they differ.
     *
     * @param list<string>                              $key  the columns of the primary key
     * @param list<array<string, bool|int|string|null>> $rows rows with the same columns
     *
     * @return int the number of rows written
     */
    public function upsert(string $table, array $key, array $rows): int
    {
        return [] === $rows ? 0 : $this->mergeStaged($table, $key, array_keys($rows[0]), $this->stage($table, $rows));
    }

    /**
     * Makes the rows of the scope exactly these ones: such as the moves of the imported Pokémon.
     *
     * @param list<string>                              $key      the columns of the primary key
     * @param string                                    $scope    the column that selects the rows to replace
     * @param list<int>                                 $scopeIds its values, even those left without rows
     * @param list<array<string, bool|int|string|null>> $rows     rows with the same columns
     *
     * @return int the number of rows written or deleted
     */
    public function replace(string $table, array $key, string $scope, array $scopeIds, array $rows): int
    {
        if ([] === $scopeIds) {
            return 0;
        }

        $staging = $this->stage($table, $rows);
        $deleted = (int) $this->connection->executeStatement(
            \sprintf('%s AND t.%s IN (?)', self::deleteMissing($table, $key, $staging), $scope),
            [$scopeIds],
            [ArrayParameterType::INTEGER],
        );

        return $deleted + ([] === $rows ? 0 : $this->mergeStaged($table, $key, array_keys($rows[0]), $staging));
    }

    /**
     * Makes the rows of the table exactly these ones.
     *
     * @param list<string>                              $key  the columns of the primary key
     * @param list<array<string, bool|int|string|null>> $rows rows with the same columns
     *
     * @return int the number of rows written or deleted
     */
    public function sync(string $table, array $key, array $rows): int
    {
        $staging = $this->stage($table, $rows);
        $deleted = $this->deleteUnstaged($table, $key, $staging);

        return $deleted + ([] === $rows ? 0 : $this->mergeStaged($table, $key, array_keys($rows[0]), $staging));
    }

    /**
     * Loads rows already in the COPY text format (tab-separated values, \N for null) into an empty
     * temporary table shaped like $table: such as the rows of an archive of the Pokédex.
     *
     * @param list<string> $columns the columns of the lines, in their order
     * @param list<string> $lines
     *
     * @return string the name of the temporary table
     */
    public function stageLines(string $table, array $columns, array $lines): string
    {
        $staging = 'staging_'.$table;
        // ON COMMIT DROP cleans up after the import; DROP first, for a transaction that has not ended yet, as in tests.
        $this->connection->executeStatement(\sprintf('DROP TABLE IF EXISTS pg_temp.%s', $staging));
        $this->connection->executeStatement(\sprintf('CREATE TEMPORARY TABLE %s (LIKE %s) ON COMMIT DROP', $staging, $table));

        if ([] !== $lines) {
            $connection = $this->connection->getNativeConnection();
            if (!$connection instanceof Pgsql) {
                throw new LogicException('The import needs the pdo_pgsql driver.');
            }
            $connection->copyFromArray($staging, $lines, fields: implode(', ', $columns));
            // Statistics, for the planner to join it as the large table it may be.
            $this->connection->executeStatement(\sprintf('ANALYZE %s', $staging));
        }

        return $staging;
    }

    /**
     * Copies the staged rows into $table: new keys are inserted, and existing rows updated when they differ.
     * The unchanged rows are left out by the join, before the INSERT: ON CONFLICT would lock each of them.
     *
     * @param list<string> $key
     * @param list<string> $columns the columns the rows set
     *
     * @return int the number of rows inserted or updated
     */
    public function mergeStaged(string $table, array $key, array $columns, string $staging): int
    {
        $values = array_values(array_diff($columns, $key));

        return (int) $this->connection->executeStatement(\sprintf(
            'INSERT INTO %1$s (%2$s) SELECT %3$s FROM %4$s s LEFT JOIN %1$s t ON %5$s WHERE t.%6$s IS NULL%7$s ON CONFLICT (%8$s) %9$s',
            $table,
            self::columns('', $columns),
            self::columns('s.', $columns),
            $staging,
            implode(' AND ', array_map(static fn (string $column): string => \sprintf('t.%1$s = s.%1$s', $column), $key)),
            $key[0],
            [] === $values ? '' : \sprintf(' OR (%s) IS DISTINCT FROM (%s)', self::columns('t.', $values), self::columns('s.', $values)),
            implode(', ', $key),
            [] === $values ? 'DO NOTHING' : \sprintf('DO UPDATE SET (%s) = ROW(%s)', self::columns('', $values), self::columns('EXCLUDED.', $values)),
        ));
    }

    /**
     * Deletes the rows of $table whose key is not staged.
     *
     * @param list<string> $key
     *
     * @return int the number of rows deleted
     */
    public function deleteUnstaged(string $table, array $key, string $staging): int
    {
        return (int) $this->connection->executeStatement(self::deleteMissing($table, $key, $staging));
    }

    /**
     * Loads the rows into an empty temporary table shaped like $table.
     *
     * @param list<array<string, bool|int|string|null>> $rows
     *
     * @return string the name of the temporary table
     */
    private function stage(string $table, array $rows): string
    {
        // COPY text format: one line per row, tab-separated values, \N for null.
        $lines = array_map(static fn (array $row): string => implode("\t", array_map(self::copyValue(...), $row)), $rows);

        return $this->stageLines($table, [] === $rows ? [] : array_keys($rows[0]), $lines);
    }

    /**
     * Deletes the rows of $table whose key is not staged; more conditions follow with AND.
     *
     * @param list<string> $key
     */
    private static function deleteMissing(string $table, array $key, string $staging): string
    {
        return \sprintf(
            'DELETE FROM %s t WHERE NOT EXISTS (SELECT FROM %s s WHERE %s)',
            $table,
            $staging,
            implode(' AND ', array_map(static fn (string $column): string => \sprintf('s.%1$s = t.%1$s', $column), $key)),
        );
    }

    /**
     * @param list<string> $names
     */
    private static function columns(string $prefix, array $names): string
    {
        return implode(', ', array_map(static fn (string $name): string => $prefix.$name, $names));
    }

    private static function copyValue(bool|int|string|null $value): string
    {
        return match (true) {
            null === $value => '\\N',
            \is_bool($value) => $value ? 't' : 'f',
            \is_int($value) => (string) $value,
            default => strtr($value, ['\\' => '\\\\', "\t" => '\\t', "\n" => '\\n', "\r" => '\\r']),
        };
    }
}
