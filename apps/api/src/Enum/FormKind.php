<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * What a Pokémon is to its species: the default form, or one of its variants.
 */
enum FormKind: string
{
    case Default = 'default';
    /** Alola, Galar, Hisui or Paldea. */
    case Regional = 'regional';
    case Mega = 'mega';
    case Gigantamax = 'gigantamax';
    /** Any other variant: Deoxys Attaque, Pikachu Cosplayeur, totems… */
    case Other = 'other';

    private const array REGIONS = ['alola', 'galar', 'hisui', 'paldea'];

    /**
     * @param string $slug such as "raichu-alola" or "venusaur-gmax"
     */
    public static function of(string $slug, bool $isDefault, bool $isMega): self
    {
        $parts = explode('-', $slug);

        return match (true) {
            $isDefault => self::Default,
            $isMega => self::Mega,
            \in_array('gmax', $parts, true) => self::Gigantamax,
            // Totems and Pikachu's caps ("pikachu-alola-cap") are not regional forms.
            \in_array('totem', $parts, true), \in_array('cap', $parts, true) => self::Other,
            [] !== array_intersect(self::REGIONS, $parts) => self::Regional,
            default => self::Other,
        };
    }
}
