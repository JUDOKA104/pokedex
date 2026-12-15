<?php

declare(strict_types=1);

namespace App\Service\Media;

use App\Enum\MediaVariant;
use App\Service\Import\BulkWriter;
use App\Service\Import\DatasetVersion;
use Doctrine\DBAL\Connection;
use InvalidArgumentException;

/**
 * Records the files the media pipeline made, from its manifest: the API then serves their addresses
 * instead of those of PokéAPI. The files of the previous run that are gone are forgotten.
 */
final readonly class MediaRegistry
{
    /** Where Apache serves the files from: apps/api/public/media. */
    private const string PATH = '~^/media/[a-z0-9][a-z0-9.-]*\.(avif|webp|gif|ogg|wav|mp3)$~';

    public function __construct(
        private Connection $connection,
        private BulkWriter $writer,
        private DatasetVersion $version,
    ) {
    }

    /**
     * @param array<mixed> $manifest {"files": [{"source", "variant", "path", "width", "height"}, …]}
     *
     * @return int the number of files recorded, changed or forgotten
     *
     * @throws InvalidArgumentException when the manifest is not one of the pipeline
     */
    public function register(array $manifest): int
    {
        $files = $manifest['files'] ?? null;
        // Never empty: a run that made nothing would forget every file.
        if (!\is_array($files) || [] === $files || !array_is_list($files)) {
            throw new InvalidArgumentException('The manifest lists no file.');
        }
        $rows = [];
        foreach ($files as $index => $file) {
            $row = self::row($file);
            if (null === $row) {
                throw new InvalidArgumentException(\sprintf('The file %d of the manifest is not valid: %s', $index, json_encode($file)));
            }
            $rows[$row['source_url'].' '.$row['variant']] = $row;
        }

        return $this->connection->transactional(function () use ($rows): int {
            $changes = $this->writer->sync('media_file', ['source_url', 'variant'], array_values($rows));
            if ($changes > 0) {
                // The answers of the API change: new cache keys.
                $this->version->bump(DatasetVersion::POKEDEX);
            }

            return $changes;
        });
    }

    /**
     * @return array{source_url: string, variant: string, path: string, width: int|null, height: int|null}|null
     */
    private static function row(mixed $file): ?array
    {
        if (!\is_array($file)) {
            return null;
        }
        $source = $file['source'] ?? null;
        $variant = \is_string($file['variant'] ?? null) ? MediaVariant::tryFrom($file['variant']) : null;
        $path = $file['path'] ?? null;
        $width = $file['width'] ?? null;
        $height = $file['height'] ?? null;
        $valid = \is_string($source) && str_starts_with($source, 'https://') && \strlen($source) <= 255
            && null !== $variant
            && \is_string($path) && \strlen($path) <= 160 && 1 === preg_match(self::PATH, $path)
            && self::isSize($width) && self::isSize($height);

        return $valid ? ['source_url' => $source, 'variant' => $variant->value, 'path' => $path, 'width' => $width, 'height' => $height] : null;
    }

    /**
     * @phpstan-assert-if-true int<1, 32767>|null $value
     */
    private static function isSize(mixed $value): bool
    {
        return null === $value || (\is_int($value) && $value >= 1 && $value <= 32767);
    }
}
