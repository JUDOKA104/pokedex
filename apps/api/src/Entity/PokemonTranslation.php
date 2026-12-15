<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * The texts of a Pokémon form, in one language of the site.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'pokemon_translation')]
class PokemonTranslation
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Pokemon $pokemon;

    /** Such as "fr" or "en". */
    #[ORM\Id]
    #[ORM\Column(length: 8)]
    public private(set) string $locale;

    /** Full name, such as "Méga-Florizarre". */
    #[ORM\Column(length: 80)]
    public private(set) string $name;

    /** Name of the form alone, such as "Forme d'Alola". Null when the species has a single form. */
    #[ORM\Column(length: 60, nullable: true)]
    public private(set) ?string $formName;
}
