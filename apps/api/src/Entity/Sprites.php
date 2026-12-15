<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * The images of a Pokémon, hosted by PokéAPI. Any of them can be missing, for the most recent Pokémon.
 */
#[ORM\Embeddable]
final readonly class Sprites
{
    public function __construct(
        /** Official artwork, large PNG. */
        #[ORM\Column(nullable: true)]
        public ?string $artwork,
        #[ORM\Column(nullable: true)]
        public ?string $artworkShiny,
        /** 3D render of Pokémon HOME, PNG. */
        #[ORM\Column(nullable: true)]
        public ?string $home,
        #[ORM\Column(nullable: true)]
        public ?string $homeShiny,
        /** Animated GIF from Pokémon Showdown, front then back view. */
        #[ORM\Column(nullable: true)]
        public ?string $animated,
        #[ORM\Column(nullable: true)]
        public ?string $animatedBack,
        #[ORM\Column(nullable: true)]
        public ?string $animatedShiny,
        #[ORM\Column(nullable: true)]
        public ?string $animatedBackShiny,
        /** Small pixel-art sprite of the games. */
        #[ORM\Column(nullable: true)]
        public ?string $pixel,
    ) {
    }
}
