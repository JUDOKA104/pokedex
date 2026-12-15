<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\LearnMethod;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A move a Pokémon learns, and how, in the game of Pokemon::$movesVersionGroup.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'pokemon_move')]
class PokemonMove
{
    #[ORM\Id]
    #[ORM\ManyToOne(inversedBy: 'moves')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Pokemon $pokemon;

    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    public private(set) Move $move;

    #[ORM\Id]
    #[ORM\Column(length: 10, enumType: LearnMethod::class)]
    public private(set) LearnMethod $method;

    /** For LearnMethod::LevelUp: the level, or 0 when learnt on evolving. 0 for the other methods. */
    #[ORM\Column(type: Types::SMALLINT, options: ['comment' => 'Level for level-up, 0 when learnt on evolving or by another method'])]
    public private(set) int $level;
}
