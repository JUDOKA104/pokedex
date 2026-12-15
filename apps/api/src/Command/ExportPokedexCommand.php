<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\Archive\PokedexArchive;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

#[AsCommand(
    name: 'pokedex:export',
    description: 'Writes the Pokédex in one compressed file, which pokedex:load reads back',
    help: <<<'HELP'
        Writes every table of the Pokédex (not the accounts nor their teams), with the media files the
        pipeline recorded. Run it after pokeapi:import and node media/build.mjs.

          <info>php %command.full_name%</info>                  data/pokedex.gz
          <info>php %command.full_name% other/file.gz</info>
        HELP,
)]
final readonly class ExportPokedexCommand
{
    public function __construct(
        private PokedexArchive $archive,
        #[Autowire('%kernel.project_dir%')]
        private string $projectDir,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('The file to write, from the folder of the API')]
        string $file = PokedexArchiveFile::DEFAULT,
    ): int {
        $path = PokedexArchiveFile::path($this->projectDir, $file);
        $startedAt = microtime(true);
        $counts = $this->archive->export($path);

        $io->table(['Table', 'Rows'], array_map(null, array_keys($counts), array_values($counts)));
        $io->success(\sprintf('Exported %d rows to %s (%.1f MB) in %.1fs.', array_sum($counts), $file, (int) filesize($path) / 1e6, microtime(true) - $startedAt));

        return Command::SUCCESS;
    }
}
