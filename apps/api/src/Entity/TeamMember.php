<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A Pokémon of a team, at its position. A species appears once per team: a team cannot hold
 * Florizarre and Méga-Florizarre together. Written by TeamMembers, in one statement per team.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'team_member')]
#[ORM\UniqueConstraint(name: 'team_member_species_unique', columns: ['team_id', 'species_id'])]
class TeamMember
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Team $team;

    /** From 1 to 6. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $position;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    public private(set) Pokemon $pokemon;

    /** The species of $pokemon, for the database to refuse a second form of it. */
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    public private(set) Species $species;
}
