<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Command\AppRoleCommand;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * The role of the API in production: it reads the Pokédex, writes the accounts, and changes nothing else.
 */
final class AppRoleCommandTest extends KernelTestCase
{
    private Connection $connection;

    protected function setUp(): void
    {
        self::bootKernel();
        $this->connection = self::getContainer()->get(Connection::class);
    }

    protected function tearDown(): void
    {
        // The role belongs to the whole server: it leaves with what it was granted in this database.
        if (false !== $this->connection->fetchOne('SELECT 1 FROM pg_roles WHERE rolname = ?', [AppRoleCommand::ROLE])) {
            $this->connection->executeStatement('DROP OWNED BY '.AppRoleCommand::ROLE);
            $this->connection->executeStatement('DROP ROLE '.AppRoleCommand::ROLE);
        }
        parent::tearDown();
    }

    public function testTheRoleReadsEverythingAndWritesOnlyTheAccounts(): void
    {
        $this->grantRole('a-password');
        // Twice: the second run updates the role instead of failing.
        $command = $this->grantRole('another-password');

        $command->assertCommandIsSuccessful();
        self::assertTrue($this->can('SELECT', 'pokemon'));
        self::assertFalse($this->can('INSERT', 'pokemon'));
        self::assertFalse($this->can('UPDATE', 'media_file'));
        self::assertFalse($this->can('TRUNCATE', 'app_user'));
        foreach (AppRoleCommand::WRITTEN_TABLES as $table) {
            self::assertTrue($this->can('INSERT', $table) && $this->can('UPDATE', $table) && $this->can('DELETE', $table), $table);
        }
        foreach (AppRoleCommand::APPENDED_COLUMNS as $table => $columns) {
            foreach ($columns as $column) {
                self::assertTrue($this->canFill($table, $column), $column);
            }
            self::assertFalse($this->canFill($table, 'id') || $this->canFill($table, 'created_at'), 'the database numbers and dates each row');
            self::assertFalse($this->can('UPDATE', $table) || $this->can('DELETE', $table) || $this->can('TRUNCATE', $table), $table);
        }
        self::assertFalse($this->connection->fetchOne("SELECT has_schema_privilege(?, 'public', 'CREATE')", [AppRoleCommand::ROLE]));
    }

    public function testNeedsAPassword(): void
    {
        self::assertSame(Command::INVALID, $this->grantRole('')->getStatusCode());
    }

    private function grantRole(string $password): CommandTester
    {
        putenv('APP_DATABASE_PASSWORD='.$password);
        $_SERVER['APP_DATABASE_PASSWORD'] = $_ENV['APP_DATABASE_PASSWORD'] = $password;
        try {
            self::ensureKernelShutdown();
            $command = new CommandTester(new Application(self::bootKernel())->find('database:app-role'));
            $command->execute([]);
        } finally {
            putenv('APP_DATABASE_PASSWORD');
            unset($_SERVER['APP_DATABASE_PASSWORD'], $_ENV['APP_DATABASE_PASSWORD']);
        }
        $this->connection = self::getContainer()->get(Connection::class);

        return $command;
    }

    private function canFill(string $table, string $column): bool
    {
        return true === $this->connection->fetchOne("SELECT has_column_privilege(?, ?, ?, 'INSERT')", [AppRoleCommand::ROLE, $table, $column]);
    }

    private function can(string $privilege, string $table): bool
    {
        return true === $this->connection->fetchOne('SELECT has_table_privilege(?, ?, ?)', [AppRoleCommand::ROLE, $table, $privilege]);
    }
}
