<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * The texts of a species, in one language of the site.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'species_translation')]
class SpeciesTranslation
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Species $species;

    /** Such as "fr" or "en". */
    #[ORM\Id]
    #[ORM\Column(length: 8)]
    public private(set) string $locale;

    #[ORM\Column(length: 60)]
    public private(set) string $name;

    /** Such as "Pokémon Graine". */
    #[ORM\Column(length: 60, nullable: true)]
    public private(set) ?string $genus;

    /** The most recent Pokédex entry. */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public private(set) ?string $description;
}
