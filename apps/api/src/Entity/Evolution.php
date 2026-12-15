<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * One way for a species to evolve into another, such as Évoli into Pyroli with a Pierre Feu.
 * The common conditions have their own columns; the rare ones are in $conditions.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'evolution')]
class Evolution
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Species $fromSpecies;

    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Species $toSpecies;

    /** From 0, when there are several ways to evolve. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $position;

    /** In PokéAPI, such as "level-up", "use-item" or "trade". */
    #[ORM\Column(length: 30)]
    public private(set) string $trigger;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $minLevel;

    /** The item to use, such as a Pierre Feu. */
    #[ORM\ManyToOne]
    public private(set) ?Item $item;

    /** The item to hold, during a trade or a level up. */
    #[ORM\ManyToOne]
    public private(set) ?Item $heldItem;

    /** The move to know. */
    #[ORM\ManyToOne]
    public private(set) ?Move $knownMove;

    /**
     * The other conditions, with the names of PokéAPI, such as {"time_of_day": "night", "min_happiness": 160}.
     *
     * @var array<string, bool|int|string|list<string>>
     */
    #[ORM\Column(type: Types::JSON, options: ['jsonb' => true])]
    public private(set) array $conditions;
}
