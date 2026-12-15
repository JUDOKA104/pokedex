<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * What the import keeps from "type/{id}".
 */
final readonly class TypeRecord
{
    /**
     * @param array<int, int> $damageTo damage in percent by defending type identifier, only when it is not 100
     */
    public function __construct(
        public int $id,
        public string $slug,
        /** @var array<string, string> by locale */
        public array $names,
        public ?string $iconUrl,
        public array $damageTo,
    ) {
    }
}
