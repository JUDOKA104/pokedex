<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\AbilityRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A Pokémon ability (talent), such as Engrais or Chlorophylle.
 */
#[ORM\Entity(repositoryClass: AbilityRepository::class, readOnly: true)]
#[ORM\Table(name: 'ability')]
class Ability
{
    /** Same identifier as in PokéAPI. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    /** English name in PokéAPI, such as "overgrow". */
    #[ORM\Column(length: 50, unique: true)]
    public private(set) string $slug;

    #[ORM\Column(length: 50)]
    public private(set) string $name;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public private(set) ?string $description;
}
