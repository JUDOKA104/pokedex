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
        public string $name,
        public ?string $description,
    ) {
    }
}
