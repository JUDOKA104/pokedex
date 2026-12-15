<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * What the import keeps from "ability/{id}".
 */
final readonly class AbilityRecord
{
    public function __construct(
        public int $id,
        public string $slug,
        /** @var array<string, string> by locale */
        public array $names,
        /** @var array<string, string|null> by locale */
        public array $descriptions,
    ) {
    }
}
