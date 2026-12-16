<?php

declare(strict_types=1);

namespace App\Command;

use App\Repository\SpeciesRepository;
use App\Service\Import\ImportProgress;
use App\Service\Import\PokedexImporter;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Helper\ProgressBar;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'pokeapi:import',
    description: 'Imports the Pokédex from PokéAPI, or updates it',
    help: <<<'HELP'
        Copies every species from PokéAPI, with its forms (Mega, Gigantamax, regional…), French and English texts,
        types, abilities, moves, evolutions, images and cries. Running it again updates the data in place.

          <info>php %command.full_name%</info>             every species
          <info>php %command.full_name% --limit=151</info> the first 151 only
          <info>php %command.full_name% --if-empty</info>  only if the Pokédex is empty, as at the first start
        HELP,
)]
final readonly class ImportPokedexCommand
{
    public function __construct(
        private PokedexImporter $importer,
        private SpeciesRepository $species,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Option('Number of species to import, from number 1 (all of them by default)')]
        ?int $limit = null,
        #[Option('Import only if the Pokédex is empty')]
        bool $ifEmpty = false,
    ): int {
        if (null !== $limit && $limit < 1) {
            $io->error('The limit must be a positive number.');

            return Command::INVALID;
        }
        if ($ifEmpty && !$this->species->isEmpty()) {
            $io->note('The Pokédex is not empty: nothing imported.');

            return Command::SUCCESS;
        }

        $io->title('PokéAPI import');
        $startedAt = microtime(true);
        $report = $this->importer->import($limit, $this->progress($io));

        $io->table(['Saved', 'Rows'], array_map(null, array_keys($report->counts()), array_values($report->counts())));
        $io->success(\sprintf('Imported %d species in %.1fs.', $report->species, microtime(true) - $startedAt));

        return Command::SUCCESS;
    }

    /**
     * One progress bar per step.
     */
    private function progress(SymfonyStyle $io): ImportProgress
    {
        return new class($io) implements ImportProgress {
            private ?ProgressBar $bar = null;

            public function __construct(
                private readonly SymfonyStyle $io,
            ) {
            }

            public function start(string $step, int $total): void
            {
                $this->bar = $this->io->createProgressBar($total);
                $this->bar->setFormat(\sprintf(' %-9s %%current%%/%%max%% [%%bar%%] %%elapsed:6s%%', $step));
                $this->bar->start();
            }

            public function advance(): void
            {
                $this->bar?->advance();
            }

            public function finish(): void
            {
                $this->bar?->finish();
                $this->io->newLine();
            }
        };
    }
}
