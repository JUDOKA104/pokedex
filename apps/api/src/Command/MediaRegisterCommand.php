<?php

declare(strict_types=1);

namespace App\Command;

use App\Service\Media\MediaRegistry;
use InvalidArgumentException;
use JsonException;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'media:register',
    description: 'Records the files made by the media pipeline, from its manifest',
    help: <<<'HELP'
        Reads the manifest written by media/build.mjs, at the root of the repository: the API then serves
        those files instead of the images and cries of PokéAPI. "-" reads it from the standard input.

          <info>php %command.full_name% manifest.json</info>
          <info>php %command.full_name% - < manifest.json</info>
        HELP,
)]
final readonly class MediaRegisterCommand
{
    public function __construct(
        private MediaRegistry $registry,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('The manifest, or "-" for the standard input')]
        string $manifest,
    ): int {
        $json = @file_get_contents('-' === $manifest ? 'php://stdin' : $manifest);
        if (false === $json) {
            $io->error(\sprintf('Cannot read %s.', $manifest));

            return Command::FAILURE;
        }

        try {
            $data = json_decode($json, true, flags: \JSON_THROW_ON_ERROR);
            $changes = $this->registry->register(\is_array($data) ? $data : []);
        } catch (JsonException|InvalidArgumentException $exception) {
            $io->error(\sprintf('The manifest is not valid: %s', $exception->getMessage()));

            return Command::FAILURE;
        }

        $io->success(0 === $changes ? 'The media files were already recorded.' : \sprintf('%d media files recorded or forgotten.', $changes));

        return Command::SUCCESS;
    }
}
