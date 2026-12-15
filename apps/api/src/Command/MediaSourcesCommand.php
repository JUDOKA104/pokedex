<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\Media\MediaSources;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(
    name: 'media:sources',
    description: 'Lists the images and cries of the Pokédex, in JSON, for the media pipeline',
    help: <<<'HELP'
        Writes to the standard output every source to process, once: its address at PokéAPI, its kind
        (artwork, sprite, animated, cry) and a readable name. Read by media/build.mjs, at the root of the repository.

          <info>php %command.full_name% > sources.json</info>
        HELP,
)]
final readonly class MediaSourcesCommand
{
    public function __construct(
        private MediaSources $sources,
    ) {
    }

    public function __invoke(OutputInterface $output): int
    {
        $output->writeln(json_encode($this->sources->all(), \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_SLASHES), OutputInterface::OUTPUT_RAW);

        return Command::SUCCESS;
    }
}
