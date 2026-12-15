<?php

declare(strict_types=1);

namespace App\Entity;

use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A data set the site serves as is, such as the Pokédex: when it last changed.
 * The API derives its HTTP cache keys (ETag) from it, so that a new import reaches every client.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'dataset')]
class Dataset
{
    /** Such as "pokedex". */
    #[ORM\Id]
    #[ORM\Column(length: 30)]
    public private(set) string $name;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    public private(set) DateTimeImmutable $updatedAt;
}
