<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * How much damage a move of one type deals to a Pokémon of another type: one row per pair of types.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'type_efficacy')]
class TypeEfficacy
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Type $attackingType;

    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Type $defendingType;

    /** In percent: 0 (no effect), 50, 100 or 200. Against two types, the factors multiply. */
    #[ORM\Column(type: Types::SMALLINT, options: ['comment' => 'Damage in percent: 0, 50, 100 or 200'])]
    public private(set) int $factor;
}
