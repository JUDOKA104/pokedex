<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * What the import keeps from "item/{id}".
 */
final readonly class ItemRecord
{
    public function __construct(
        public int $id,
        public string $slug,
        /** @var array<string, string> by locale */
        public array $names,
        public ?string $spriteUrl,
    ) {
    }
}
