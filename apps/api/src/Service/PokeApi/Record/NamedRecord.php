<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * A resource that only needs its names, such as "egg-group/{id}".
 */
final readonly class NamedRecord
{
    public function __construct(
        public int $id,
        public string $slug,
        /** @var array<string, string> by locale */
        public array $names,
    ) {
    }
}
