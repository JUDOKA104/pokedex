<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\SpeciesRepository;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A Pokémon species, such as Florizarre: what its forms share (texts, breeding, evolution family).
 * Its forms, with their own types, stats and images, are the Pokémon of $varieties.
 */
#[ORM\Entity(repositoryClass: SpeciesRepository::class, readOnly: true)]
#[ORM\Table(name: 'species')]
#[ORM\Index(name: 'species_evolution_chain_idx', columns: ['evolution_chain_id'])]
class Species
{
    /** The national Pokédex number, which is also the identifier in PokéAPI. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    /** English name in PokéAPI, such as "venusaur". */
    #[ORM\Column(length: 50, unique: true)]
    public private(set) string $slug;

    #[ORM\Column(length: 50)]
    public private(set) string $name;

    /** Such as "Pokémon Graine". */
    #[ORM\Column(length: 50, nullable: true)]
    public private(set) ?string $genus;

    /** The most recent Pokédex entry. */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public private(set) ?string $description;

    /** The generation that introduced the species, from 1. */
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $generation;

    /** Main colour in PokéAPI, such as "green": usable for the background of a card. */
    #[ORM\Column(length: 10)]
    public private(set) string $color;

    /** Experience curve in PokéAPI, such as "medium-slow". */
    #[ORM\Column(length: 30)]
    public private(set) string $growthRate;

    /** Share of females, in eighths: 0 always male, 8 always female, null genderless. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true, options: ['comment' => 'Share of females in eighths, null when genderless'])]
    public private(set) ?int $genderRate;

    /** From 3 (hardest) to 255 (easiest). */
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $captureRate;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $baseHappiness;

    /** Egg cycles before hatching. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $hatchCounter;

    #[ORM\Column]
    public private(set) bool $isBaby;

    #[ORM\Column]
    public private(set) bool $isLegendary;

    #[ORM\Column]
    public private(set) bool $isMythical;

    /** Shared by every species of the same evolution family. */
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $evolutionChainId;

    /** @var Collection<int, EggGroup> */
    #[ORM\ManyToMany(targetEntity: EggGroup::class)]
    #[ORM\JoinTable(name: 'species_egg_group')]
    #[ORM\OrderBy(['id' => 'ASC'])]
    public private(set) Collection $eggGroups;

    /** @var Collection<int, Pokemon> the default form first */
    #[ORM\OneToMany(targetEntity: Pokemon::class, mappedBy: 'species')]
    #[ORM\OrderBy(['id' => 'ASC'])]
    public private(set) Collection $varieties;
}
