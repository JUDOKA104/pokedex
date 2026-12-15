<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * An egg group, such as Monstre or Plante: two Pokémon breed when they share one.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'egg_group')]
class EggGroup
{
    /** Same identifier as in PokéAPI. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    /** English name in PokéAPI, such as "monster". */
    #[ORM\Column(length: 20, unique: true)]
    public private(set) string $slug;

    #[ORM\Column(length: 30)]
    public private(set) string $name;
}
