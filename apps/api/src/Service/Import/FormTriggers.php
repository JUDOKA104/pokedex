<?php

declare(strict_types=1);

namespace App\Service\Import;

use App\Service\PokeApi\Record\PokemonRecord;
use App\Service\PokeApi\Record\SpeciesRecord;

/**
 * What makes a form appear in battle: the Mega Stone it holds, the orb of a Primal Reversion,
 * or, for Mega Rayquaza, a move it knows.
 *
 * PokéAPI files the Mega Stones in one category, but links none of them to its form. The text of each stone
 * names its Pokémon ("A Charizard holding this stone…"), and the letter of the stone gives the form:
 * Charizardite X makes Mega Charizard X. The orbs and Dragon Ascent are the only other triggers:
 * PokéAPI files them with the plot items and the moves, so they are named here.
 */
final readonly class FormTriggers
{
    /** The category of the Mega Stones in PokéAPI ("item-category/44"). */
    public const int MEGA_STONES = 44;

    /** Item by form: the Red Orb (467) for Primal Groudon, the Blue Orb (468) for Primal Kyogre. */
    public const array ORBS = ['groudon-primal' => 467, 'kyogre-primal' => 468];

    /** Move by form: Mega Rayquaza needs Dragon Ascent (620), not a stone. */
    public const array MOVES = ['rayquaza-mega' => 620];

    /**
     * The orbs to fetch: those of the forms imported.
     *
     * @param array<int, PokemonRecord> $pokemon
     *
     * @return list<int>
     */
    public static function orbIds(array $pokemon): array
    {
        return array_values(array_intersect_key(self::ORBS, self::bySlug($pokemon)));
    }

    /**
     * @param array<int, PokemonRecord> $pokemon
     *
     * @return list<int>
     */
    public static function moveIds(array $pokemon): array
    {
        return array_values(array_intersect_key(self::MOVES, self::bySlug($pokemon)));
    }

    /**
     * The item each form needs, among the stones and orbs read.
     *
     * @param array<int, PokemonRecord>                     $pokemon
     * @param array<int, SpeciesRecord>                     $species
     * @param array<int, array{slug: string, text: string}> $stones  by item identifier: the slug, and the latest English text
     *
     * @return array<int, int> item identifier by Pokémon identifier
     */
    public static function items(array $pokemon, array $species, array $stones): array
    {
        $items = [];
        foreach ($pokemon as $form) {
            if (isset(self::ORBS[$form->slug])) {
                $items[$form->id] = self::ORBS[$form->slug];
                continue;
            }
            // "charizard-mega-x", "absol-mega-z", "meowstic-female-mega": the letter, or none.
            if (1 !== preg_match('/-mega(?:-([xyz]))?$/', $form->slug, $mega)) {
                continue;
            }
            $name = $species[$form->speciesId]->names['en'] ?? null;
            foreach ($stones as $itemId => $stone) {
                $letter = 1 === preg_match('/-([xyz])$/', $stone['slug'], $match) ? $match[1] : '';
                if (null !== $name && $letter === ($mega[1] ?? '') && 1 === preg_match('/\b'.preg_quote($name, '/').'\b/u', $stone['text'])) {
                    $items[$form->id] = $itemId;
                    break;
                }
            }
        }

        return $items;
    }

    /**
     * @param array<int, PokemonRecord> $pokemon
     *
     * @return array<int, int> move identifier by Pokémon identifier
     */
    public static function moves(array $pokemon): array
    {
        $moves = [];
        foreach ($pokemon as $form) {
            if (isset(self::MOVES[$form->slug])) {
                $moves[$form->id] = self::MOVES[$form->slug];
            }
        }

        return $moves;
    }

    /**
     * @param array<int, PokemonRecord> $pokemon
     *
     * @return array<string, true>
     */
    private static function bySlug(array $pokemon): array
    {
        return array_fill_keys(array_map(static fn (PokemonRecord $form): string => $form->slug, array_values($pokemon)), true);
    }
}
