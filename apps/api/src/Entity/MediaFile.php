<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\MediaVariant;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A file the site serves itself, made from an image or a cry of PokéAPI by the media pipeline (media/ at
 * the root of the repository). Its name holds a hash of its content: it is cached for a year.
 *
 * The queries read it through two SQL functions (see the migration): media_path() and media_image(),
 * which fall back to the address of the source while the pipeline has not processed it.
 */
#[ORM\Entity(readOnly: true)]
#[ORM\Table(name: 'media_file')]
class MediaFile
{
    /** The address of the source at PokéAPI, as the Pokédex tables keep it. */
    #[ORM\Id]
    #[ORM\Column(length: 255)]
    public private(set) string $sourceUrl;

    #[ORM\Id]
    #[ORM\Column(length: 8, enumType: MediaVariant::class)]
    public private(set) MediaVariant $variant;

    /** Such as "/media/pikachu.artwork.thumb.3f9a1c2b.avif". */
    #[ORM\Column(length: 160)]
    public private(set) string $path;

    /** In pixels; null for a sound. */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $width;

    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    public private(set) ?int $height;
}
