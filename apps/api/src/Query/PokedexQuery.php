<?php

declare(strict_types=1);

namespace App\Query;

use Doctrine\DBAL\Connection;
use UnexpectedValueException;

/**
 * The index of the Pokédex, in every language at once: every form with what the list shows (its images,
 * Shiny and animated included), sorts and filters on, the types and their efficacy. The web app loads it
 * once, then searches, sorts and filters without another request; with every name, a search finds
 * "Pikachu" in French and in English.
 *
 * PostgreSQL writes the JSON: PHP passes it on as is.
 */
final readonly class PokedexQuery
{
    private const string SQL = <<<'SQL'
        WITH
        type_names AS (
            SELECT type_id, json_object_agg(locale, name ORDER BY locale) AS names FROM type_translation GROUP BY type_id
        ),
        pokemon_names AS (
            SELECT pokemon_id, json_object_agg(locale, name ORDER BY locale) AS names FROM pokemon_translation GROUP BY pokemon_id
        ),
        efficacy AS (
            -- Only what differs from normal damage (100 %), by attacking type then defending type.
            SELECT a.slug, json_object_agg(d.slug, e.factor ORDER BY d.id) AS factors
            FROM type_efficacy e
            JOIN type a ON a.id = e.attacking_type_id
            JOIN type d ON d.id = e.defending_type_id
            WHERE e.factor <> 100
            GROUP BY a.slug
        )
        SELECT json_build_object(
            'types', (
                SELECT coalesce(json_agg(json_build_object('slug', t.slug, 'names', n.names, 'icon', media_path(t.icon_url, 'full')) ORDER BY t.id), '[]')
                FROM type t JOIN type_names n ON n.type_id = t.id
            ),
            'efficacy', (SELECT coalesce(json_object_agg(slug, factors), '{}') FROM efficacy),
            'pokemon', (
                SELECT coalesce(json_agg(json_build_object(
                    'id', p.id,
                    'species', p.species_id,
                    'slug', p.slug,
                    'names', n.names,
                    'kind', p.form_kind,
                    'types', array_remove(ARRAY[t1.slug, t2.slug], NULL),
                    'generation', s.generation,
                    'tags', array_remove(ARRAY[
                        CASE WHEN s.is_legendary THEN 'legendary' END,
                        CASE WHEN s.is_mythical THEN 'mythical' END,
                        CASE WHEN s.is_baby THEN 'baby' END
                    ], NULL),
                    'height', p.height,
                    'weight', p.weight,
                    'stats', ARRAY[p.stat_hp, p.stat_attack, p.stat_defense, p.stat_special_attack, p.stat_special_defense, p.stat_speed],
                    'sprite', media_path(coalesce(p.sprite_artwork, p.sprite_home, p.sprite_pixel), 'thumb'),
                    'spriteShiny', media_path(coalesce(p.sprite_artwork_shiny, p.sprite_home_shiny), 'thumb'),
                    'animated', media_path(p.sprite_animated, 'full'),
                    'animatedShiny', media_path(p.sprite_animated_shiny, 'full')
                ) ORDER BY p.species_id, p.id), '[]')
                FROM pokemon p
                JOIN species s ON s.id = p.species_id
                JOIN pokemon_names n ON n.pokemon_id = p.id
                JOIN type t1 ON t1.id = p.primary_type_id
                LEFT JOIN type t2 ON t2.id = p.secondary_type_id
            )
        )
        SQL;

    public function __construct(
        private Connection $connection,
    ) {
    }

    public function json(): string
    {
        $json = $this->connection->fetchOne(self::SQL);

        return \is_string($json) ? $json : throw new UnexpectedValueException('The Pokédex query returns JSON.');
    }
}
