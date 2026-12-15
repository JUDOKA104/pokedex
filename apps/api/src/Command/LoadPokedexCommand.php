<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\Archive\PokedexArchive;
use InvalidArgumentException;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

#[AsCommand(
    name: 'pokedex:load',
    description: 'Fills the Pokédex from a file of pokedex:export, without PokéAPI',
    help: <<<'HELP'
        Merges the archive into the database, like the import: only what differs is written. The archive
        must come from the same schema (the same last migration).

          <info>php %command.full_name%</info>             data/pokedex.gz
          <info>php %command.full_name% --if-empty</info>  only if the Pokédex is empty, as at the first start
        HELP,
)]
final readonly class LoadPokedexCommand
{
    public function __construct(
        private PokedexArchive $archive,
        #[Autowire('%kernel.project_dir%')]
        private string $projectDir,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('The file to read, from the folder of the API')]
        string $file = PokedexArchiveFile::DEFAULT,
        #[Option('Load only if the Pokédex is empty')]
        bool $ifEmpty = false,
    ): int {
        if ($ifEmpty && !$this->archive->isPokedexEmpty()) {
            $io->note('The Pokédex is not empty: nothing loaded.');

            return Command::SUCCESS;
        }

        $startedAt = microtime(true);
        try {
            $changes = $this->archive->load(PokedexArchiveFile::path($this->projectDir, $file));
        } catch (InvalidArgumentException $exception) {
            $io->error($exception->getMessage());

            return Command::FAILURE;
        }
        $io->success(\sprintf('Loaded %s: %d rows written or deleted, in %.1fs.', $file, $changes, microtime(true) - $startedAt));

        return Command::SUCCESS;
    }
}
