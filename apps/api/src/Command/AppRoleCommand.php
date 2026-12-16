<?php

declare(strict_types=1);

namespace App\Command;

use Doctrine\DBAL\Connection;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

#[AsCommand(
    name: 'database:app-role',
    description: 'Gives the API its own database role: it reads the Pokédex and writes only the accounts',
    help: <<<'HELP'
        Run by the owner of the database, after the migrations (docker/prod/entrypoint.sh). The password comes
        from APP_DATABASE_PASSWORD, never from an argument, which any process of the machine could read.

          <info>APP_DATABASE_PASSWORD=… php %command.full_name%</info>
        HELP,
)]
final readonly class AppRoleCommand
{
    public const string ROLE = 'pokedex_app';

    /** The tables the API writes while it answers; it only reads the others, and changes no schema. */
    public const array WRITTEN_TABLES = ['app_user', 'team', 'team_member', 'user_session', 'rememberme_token', 'cache_items'];

    /**
     * The tables it only adds to, and the columns it fills: what it wrote there, a flaw of the API can
     * neither change nor erase, nor date in the past (the database numbers and dates each row).
     */
    public const array APPENDED_COLUMNS = ['admin_action' => ['admin_id', 'admin', 'kind', 'target', 'detail']];

    public function __construct(
        private Connection $connection,
        #[Autowire(env: 'default::APP_DATABASE_PASSWORD')]
        private ?string $password,
    ) {
    }

    public function __invoke(SymfonyStyle $io): int
    {
        if (null === $this->password || '' === $this->password) {
            $io->error('Set the password of the role in APP_DATABASE_PASSWORD.');

            return Command::INVALID;
        }

        // compose.yaml creates an owner without these rights; a database created before keeps its superuser.
        if (1 === $this->connection->fetchOne('SELECT rolsuper::int FROM pg_roles WHERE rolname = current_user')) {
            $io->warning('The owner of the database is a superuser: harmless on a developer\'s machine, not online. `docker compose down --volumes` creates the production database again, with an owner that is not.');
        }

        $exists = false !== $this->connection->fetchOne('SELECT 1 FROM pg_roles WHERE rolname = ?', [self::ROLE]);
        $role = $this->connection->quoteSingleIdentifier(self::ROLE);
        $database = $this->connection->quoteSingleIdentifier($this->connection->getDatabase() ?? 'pokedex');

        $this->connection->executeStatement(\sprintf('%s ROLE %s LOGIN PASSWORD %s', $exists ? 'ALTER' : 'CREATE', $role, $this->connection->quote($this->password)));
        // A query that runs away cannot hold the database: the API answers in milliseconds.
        $this->connection->executeStatement(\sprintf("ALTER ROLE %s SET statement_timeout = '10s'", $role));
        // Granted again after each migration: a new table is readable at once, and nothing more.
        foreach ([
            'GRANT CONNECT ON DATABASE %2$s TO %1$s',
            'GRANT USAGE ON SCHEMA public TO %1$s',
            'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %1$s',
            'GRANT SELECT ON ALL TABLES IN SCHEMA public TO %1$s',
            'GRANT INSERT, UPDATE, DELETE ON %3$s TO %1$s',
            'GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO %1$s',
        ] as $statement) {
            $this->connection->executeStatement(\sprintf($statement, $role, $database, implode(', ', self::WRITTEN_TABLES)));
        }
        foreach (self::APPENDED_COLUMNS as $table => $columns) {
            $this->connection->executeStatement(\sprintf('GRANT INSERT (%s) ON %s TO %s', implode(', ', $columns), $table, $role));
        }

        $io->success(\sprintf('The role %s reads the Pokédex, writes %s and adds to %s.', self::ROLE, implode(', ', self::WRITTEN_TABLES), implode(', ', array_keys(self::APPENDED_COLUMNS))));

        return Command::SUCCESS;
    }
}
