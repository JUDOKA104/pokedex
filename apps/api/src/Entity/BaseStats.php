<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * The six stats of a Pokémon: its base stats, or the effort values (EV) it gives when defeated.
 */
#[ORM\Embeddable]
final readonly class BaseStats
{
    public function __construct(
        #[ORM\Column(type: Types::SMALLINT)]
        public int $hp,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $attack,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $defense,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $specialAttack,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $specialDefense,
        #[ORM\Column(type: Types::SMALLINT)]
        public int $speed,
    ) {
    }

    public function total(): int
    {
        return $this->hp + $this->attack + $this->defense + $this->specialAttack + $this->specialDefense + $this->speed;
    }
}
