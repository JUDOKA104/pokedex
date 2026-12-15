<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\FormKind;
use App\Repository\PokemonRepository;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A Pokémon: one form of a species, such as Florizarre, Méga-Florizarre or Florizarre Gigamax.
 * The default form of a species has the same identifier as the species.
 */
#[ORM\Entity(repositoryClass: PokemonRepository::class, readOnly: true)]
#[ORM\Table(name: 'pokemon')]
class Pokemon
{
    /** Same identifier as in PokéAPI: the national number for a default form, from 10001 for the others. */
    #[ORM\Id]
    #[ORM\Column(type: Types::SMALLINT)]
    public private(set) int $id;

    #[ORM\ManyToOne(inversedBy: 'varieties')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Species $species;

    /** English name in PokéAPI, such as "venusaur-mega". */
    #[ORM\Column(length: 50, unique: true)]
    public private(set) string $slug;

    /** Full name, such as "Méga-Florizarre". */
    #[ORM\Column(length: 80)]
    public private(set) string $name;

    /** Name of the form alone, such as "Forme d'Alola". Null when the species has a single form. */
    #[ORM\Column(length: 50, nullable: true)]
    public private(set) ?string $formName;

    #[ORM\Column(length: 12, enumType: FormKind::class)]
    public private(set) FormKind $formKind;

    /** Only exists during a battle, such as a Mega Evolution. */
    #[ORM\Column]
    public private(set) bool $isBattleOnly;

    #[ORM\Column(type: Types::SMALLINT, options: ['comment' => 'In decimetres'])]
    public private(set) int $height;

    #[ORM\Column(type: Types::SMALLINT, options: ['comment' => 'In hectograms'])]
    public private(set) int $weight;

    /** Experience gained by defeating it. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $baseExperience;

    #[ORM\Embedded(class: BaseStats::class, columnPrefix: 'stat_')]
    public private(set) BaseStats $stats;

    /** Effort values (EV) gained by defeating it. */
    #[ORM\Embedded(class: BaseStats::class, columnPrefix: 'effort_')]
    public private(set) BaseStats $effort;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false)]
    public private(set) Type $primaryType;

    #[ORM\ManyToOne]
    public private(set) ?Type $secondaryType;

    #[ORM\Embedded(class: Sprites::class, columnPrefix: 'sprite_')]
    public private(set) Sprites $sprites;

    /** Cry of the latest games, in Ogg Vorbis. */
    #[ORM\Column(nullable: true)]
    public private(set) ?string $cryUrl;

    /** Original cry of the first games, in Ogg Vorbis. */
    #[ORM\Column(nullable: true)]
    public private(set) ?string $cryLegacyUrl;

    /** The game the moves come from, such as "scarlet-violet". Null when PokéAPI lists no move. */
    #[ORM\Column(length: 40, nullable: true)]
    public private(set) ?string $movesVersionGroup;

    /** @var Collection<int, PokemonAbility> */
    #[ORM\OneToMany(targetEntity: PokemonAbility::class, mappedBy: 'pokemon')]
    #[ORM\OrderBy(['slot' => 'ASC'])]
    public private(set) Collection $abilities;

    /** @var Collection<int, PokemonMove> */
    #[ORM\OneToMany(targetEntity: PokemonMove::class, mappedBy: 'pokemon', fetch: 'EXTRA_LAZY')]
    #[ORM\OrderBy(['method' => 'ASC', 'level' => 'ASC'])]
    public private(set) Collection $moves;
}
