<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * An ability a Pokémon can have, in its slot.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'pokemon_ability')]
class PokemonAbility
{
    #[ORM\Id]
    #[ORM\ManyToOne(inversedBy: 'abilities')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Pokemon $pokemon;

    /** 1 and 2 for the usual abilities, 3 for the hidden one. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $slot;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    public private(set) Ability $ability;

    /** A hidden ability (talent caché) is rarer, obtained through special means. */
    #[ORM\Column]
    public private(set) bool $isHidden;
}
