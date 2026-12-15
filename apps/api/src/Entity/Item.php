<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * An item used by an evolution, such as Pierre Feu. Only the items that evolutions need are imported.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'item')]
class Item
{
    /** Same identifier as in PokéAPI. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    /** English name in PokéAPI, such as "fire-stone". */
    #[ORM\Column(length: 60, unique: true)]
    public private(set) string $slug;

    #[ORM\Column(length: 60)]
    public private(set) string $name;

    #[ORM\Column(nullable: true)]
    public private(set) ?string $spriteUrl;
}
