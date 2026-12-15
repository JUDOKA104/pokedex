<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

use App\Enum\DamageClass;

/**
 * What the import keeps from "move/{id}".
 */
final readonly class MoveRecord
{
    public function __construct(
        public int $id,
        public string $slug,
        /** @var array<string, string> by locale */
        public array $names,
        /** @var array<string, string|null> by locale */
        public array $descriptions,
        public int $typeId,
        public DamageClass $damageClass,
        public ?int $power,
        public ?int $accuracy,
        public ?int $pp,
        public int $priority,
        public int $generation,
    ) {
    }
}
