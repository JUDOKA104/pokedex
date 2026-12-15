<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * The texts of a type, in one language of the site.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'type_translation')]
class TypeTranslation
{
    #[ORM\Id]
    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) Type $type;

    /** Such as "fr" or "en". */
    #[ORM\Id]
    #[ORM\Column(length: 8)]
    public private(set) string $locale;

    #[ORM\Column(length: 30)]
    public private(set) string $name;
}
