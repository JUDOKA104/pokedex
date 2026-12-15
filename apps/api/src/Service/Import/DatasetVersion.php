<?php

declare(strict_types=1);

namespace App\Service\Import;

use Doctrine\DBAL\Connection;

/**
 * Dates a change of a data set the site serves, such as the Pokédex: the API derives its HTTP cache keys
 * from that date (DatasetCache), so that a change reaches every client. Call it in the transaction that changes the data.
 */
final readonly class DatasetVersion
{
    public const string POKEDEX = 'pokedex';

    public function __construct(
        private Connection $connection,
    ) {
    }

    public function bump(string $dataset): void
    {
        $this->connection->executeStatement(
            'INSERT INTO dataset (name, updated_at) VALUES (?, now()) ON CONFLICT (name) DO UPDATE SET updated_at = EXCLUDED.updated_at',
            [$dataset],
        );
    }
}
