<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\DamageClass;
use App\Repository\MoveRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A move (capacité), such as Charge or Fouet Lianes.
 */
#[ORM\Entity(repositoryClass: MoveRepository::class, readOnly: true)]
#[ORM\Table(name: 'move')]
class Move
{
    /** Same identifier as in PokéAPI. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    /** English name in PokéAPI, such as "tackle". */
    #[ORM\Column(length: 50, unique: true)]
    public private(set) string $slug;

    #[ORM\Column(length: 50)]
    public private(set) string $name;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public private(set) ?string $description;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    public private(set) Type $type;

    #[ORM\Column(length: 10, enumType: DamageClass::class)]
    public private(set) DamageClass $damageClass;

    /** Null for a move that deals no direct damage. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $power;

    /** In percent. Null for a move that never misses. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $accuracy;

    /** Power points: how many times the move can be used. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $pp;

    /** From -7 to 5: a higher priority acts first. */
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $priority;

    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $generation;
}
