<?php

declare(strict_types=1);

use App\Kernel;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\BufferedOutput;
use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__).'/vendor/autoload.php';

new Dotenv()->bootEnv(dirname(__DIR__).'/.env');

if ($_SERVER['APP_DEBUG']) {
    umask(0o000);
}

useDockerDatabase(dirname(__DIR__, 3).'/.env');
prepareDatabase();

/**
 * With no DATABASE_URL (outside Docker and CI), the tests use the PostgreSQL of the Docker stack,
 * with the credentials of the root .env. Its port is published on localhost:5433 (see compose.yaml).
 */
function useDockerDatabase(string $stackSettings): void
{
    if ('' !== ($_SERVER['DATABASE_URL'] ?? '') || !is_file($stackSettings)) {
        return;
    }

    $settings = new Dotenv()->parse((string) file_get_contents($stackSettings), $stackSettings);
    $setting = static fn (string $name): string => rawurlencode(is_string($settings[$name] ?? null) ? $settings[$name] : '');
    $_SERVER['DATABASE_URL'] = $_ENV['DATABASE_URL'] = sprintf(
        'postgresql://%s:%s@127.0.0.1:5433/%s?serverVersion=18&charset=utf8',
        $setting('POSTGRES_USER'),
        $setting('POSTGRES_PASSWORD'),
        $setting('POSTGRES_DB'),
    );
}

/**
 * Creates the test database if needed (its name ends with "_test"), then plays the migrations.
 * Each test then runs in a transaction, rolled back at its end (DAMADoctrineTestBundle).
 */
function prepareDatabase(): void
{
    // In debug, as the tests boot it: the cached container is rebuilt when the code changes (a new migration…).
    $kernel = new Kernel('test', true);
    $application = new Application($kernel);
    $application->setAutoExit(false);

    $commands = [
        ['command' => 'doctrine:database:create', '--if-not-exists' => true],
        ['command' => 'doctrine:migrations:migrate', '--no-interaction' => true, '--allow-no-migration' => true],
    ];
    foreach ($commands as $command) {
        $output = new BufferedOutput();
        if (0 !== $application->run(new ArrayInput($command), $output)) {
            throw new RuntimeException(sprintf("The test database is not ready, \"%s\" failed:\n%s", $command['command'], $output->fetch()));
        }
    }

    $kernel->shutdown();
}
