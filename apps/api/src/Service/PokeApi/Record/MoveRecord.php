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
        public string $name,
        public ?string $description,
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
