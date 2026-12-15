<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\TypeRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A Pokémon type, such as Plante or Feu. Its efficacy against the others is in TypeEfficacy.
 */
#[ORM\Entity(repositoryClass: TypeRepository::class, readOnly: true)]
#[ORM\Table(name: 'type')]
class Type
{
    /** Same identifier as in PokéAPI. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    /** English name in PokéAPI, such as "grass": stable, used by the web app for colours. */
    #[ORM\Column(length: 20, unique: true)]
    public private(set) string $slug;

    #[ORM\Column(length: 30)]
    public private(set) string $name;

    /** Round symbol of the type, from Pokémon Scarlet and Violet. */
    #[ORM\Column(nullable: true)]
    public private(set) ?string $iconUrl;
}
