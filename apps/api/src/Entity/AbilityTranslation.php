<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * The texts of an ability, in one language of the site.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'ability_translation')]
class AbilityTranslation
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Ability $ability;

    /** Such as "fr" or "en". */
    #[ORM\Id]
    #[ORM\Column(length: 8)]
    public private(set) string $locale;

    #[ORM\Column(length: 60)]
    public private(set) string $name;

    /** The most recent game text. */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public private(set) ?string $description;
}
