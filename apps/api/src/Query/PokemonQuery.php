<?php

declare(strict_types=1);

namespace App\Query;

use App\Enum\Locale;
use Doctrine\DBAL\Connection;

/**
 * Everything the page of a Pokémon shows, in one language: its species, abilities, forms and what triggers them,
 * evolution family, moves, and the species before and after it in the national Pokédex.
 *
 * PostgreSQL writes the JSON: PHP passes it on as is.
 */
final readonly class PokemonQuery
{
    private const string SQL = <<<'SQL'
        SELECT json_build_object(
            'id', p.id,
            'species', s.id,
            'slug', p.slug,
            'name', pt.name,
            'formName', pt.form_name,
            'kind', p.form_kind,
            'battleOnly', p.is_battle_only,
            -- What makes the form appear in battle: the item it holds, or the move it knows (Mega Rayquaza).
            'formItem', CASE WHEN fi.id IS NOT NULL THEN json_build_object('slug', fi.slug, 'name', fit.name, 'sprite', media_path(fi.sprite_url, 'full')) END,
            'formMove', CASE WHEN fm.id IS NOT NULL THEN json_build_object('slug', fm.slug, 'name', fmt.name) END,
            -- The form it comes from, to compare: its stats, its size.
            'defaultForm', (
                SELECT json_build_object(
                    'id', d.id, 'slug', d.slug, 'name', dt.name, 'height', d.height, 'weight', d.weight,
                    'stats', json_build_object(
                        'hp', d.stat_hp, 'attack', d.stat_attack, 'defense', d.stat_defense,
                        'specialAttack', d.stat_special_attack, 'specialDefense', d.stat_special_defense, 'speed', d.stat_speed
                    )
                )
                FROM pokemon d
                JOIN pokemon_translation dt ON dt.pokemon_id = d.id AND dt.locale = :locale
                WHERE d.species_id = s.id AND d.form_kind = 'default' AND d.id <> p.id
            ),
            'genus', st.genus,
            'description', st.description,
            'generation', s.generation,
            'color', s.color,
            'growthRate', s.growth_rate,
            'genderRate', s.gender_rate,
            'captureRate', s.capture_rate,
            'baseHappiness', s.base_happiness,
            'hatchCounter', s.hatch_counter,
            'tags', array_remove(ARRAY[
                CASE WHEN s.is_legendary THEN 'legendary' END,
                CASE WHEN s.is_mythical THEN 'mythical' END,
                CASE WHEN s.is_baby THEN 'baby' END
            ], NULL),
            'height', p.height,
            'weight', p.weight,
            'baseExperience', p.base_experience,
            'types', array_remove(ARRAY[t1.slug, t2.slug], NULL),
            'stats', json_build_object(
                'hp', p.stat_hp, 'attack', p.stat_attack, 'defense', p.stat_defense,
                'specialAttack', p.stat_special_attack, 'specialDefense', p.stat_special_defense, 'speed', p.stat_speed
            ),
            'effort', json_build_object(
                'hp', p.effort_hp, 'attack', p.effort_attack, 'defense', p.effort_defense,
                'specialAttack', p.effort_special_attack, 'specialDefense', p.effort_special_defense, 'speed', p.effort_speed
            ),
            -- Each image: {"src", "width", "height"}, or null when PokéAPI has none.
            'sprites', json_build_object(
                'artwork', media_image(p.sprite_artwork, 'full'), 'artworkShiny', media_image(p.sprite_artwork_shiny, 'full'),
                'home', media_image(p.sprite_home, 'full'), 'homeShiny', media_image(p.sprite_home_shiny, 'full'),
                'animated', media_image(p.sprite_animated, 'full'), 'animatedBack', media_image(p.sprite_animated_back, 'full'),
                'animatedShiny', media_image(p.sprite_animated_shiny, 'full'), 'animatedBackShiny', media_image(p.sprite_animated_back_shiny, 'full'),
                'pixel', media_image(p.sprite_pixel, 'full')
            ),
            'cries', json_build_object('latest', media_path(p.cry_url, 'full'), 'legacy', media_path(p.cry_legacy_url, 'full')),
            'abilities', (
                SELECT coalesce(json_agg(json_build_object(
                    'slug', a.slug, 'name', at.name, 'description', at.description, 'hidden', pa.is_hidden
                ) ORDER BY pa.slot), '[]')
                FROM pokemon_ability pa
                JOIN ability a ON a.id = pa.ability_id
                JOIN ability_translation at ON at.ability_id = a.id AND at.locale = :locale
                WHERE pa.pokemon_id = p.id
            ),
            'eggGroups', (
                SELECT coalesce(json_agg(json_build_object('slug', g.slug, 'name', gt.name) ORDER BY g.id), '[]')
                FROM species_egg_group sg
                JOIN egg_group g ON g.id = sg.egg_group_id
                JOIN egg_group_translation gt ON gt.egg_group_id = g.id AND gt.locale = :locale
                WHERE sg.species_id = s.id
            ),
            'forms', (
                SELECT json_agg(json_build_object(
                    'id', f.id, 'slug', f.slug, 'name', ft.name, 'formName', ft.form_name, 'kind', f.form_kind,
                    'types', array_remove(ARRAY[ft1.slug, ft2.slug], NULL),
                    'sprite', media_path(coalesce(f.sprite_artwork, f.sprite_home, f.sprite_pixel), 'thumb'),
                    'item', CASE WHEN fri.id IS NOT NULL THEN json_build_object('slug', fri.slug, 'name', frit.name, 'sprite', media_path(fri.sprite_url, 'full')) END
                ) ORDER BY f.id)
                FROM pokemon f
                JOIN pokemon_translation ft ON ft.pokemon_id = f.id AND ft.locale = :locale
                LEFT JOIN item fri ON fri.id = f.form_item_id
                LEFT JOIN item_translation frit ON frit.item_id = fri.id AND frit.locale = :locale
                JOIN type ft1 ON ft1.id = f.primary_type_id
                LEFT JOIN type ft2 ON ft2.id = f.secondary_type_id
                WHERE f.species_id = s.id
            ),
            'evolution', json_build_object(
                -- The species of the family, each with its default form, and its battle forms: Mega Evolutions,
                -- Gigantamax, Primal Reversions, with the item or the move each one needs.
                'species', (
                    SELECT json_agg(json_build_object(
                        'id', cs.id, 'pokemon', cp.id, 'name', cst.name,
                        'types', array_remove(ARRAY[ct1.slug, ct2.slug], NULL),
                        'sprite', media_path(coalesce(cp.sprite_artwork, cp.sprite_home, cp.sprite_pixel), 'thumb'),
                        'battleForms', (
                            SELECT coalesce(json_agg(json_build_object(
                                'id', bf.id,
                                'item', CASE WHEN bi.id IS NOT NULL THEN json_build_object('slug', bi.slug, 'name', bft.name, 'sprite', media_path(bi.sprite_url, 'full')) END,
                                'move', CASE WHEN bm.id IS NOT NULL THEN json_build_object('slug', bm.slug, 'name', bmt.name) END
                            ) ORDER BY bf.id), '[]')
                            FROM pokemon bf
                            LEFT JOIN item bi ON bi.id = bf.form_item_id
                            LEFT JOIN item_translation bft ON bft.item_id = bi.id AND bft.locale = :locale
                            LEFT JOIN move bm ON bm.id = bf.form_move_id
                            LEFT JOIN move_translation bmt ON bmt.move_id = bm.id AND bmt.locale = :locale
                            WHERE bf.species_id = cs.id
                                AND (bf.form_kind IN ('mega', 'gigantamax') OR bf.form_item_id IS NOT NULL OR bf.form_move_id IS NOT NULL)
                        )
                    ) ORDER BY cs.id)
                    FROM species cs
                    JOIN species_translation cst ON cst.species_id = cs.id AND cst.locale = :locale
                    JOIN pokemon cp ON cp.species_id = cs.id AND cp.form_kind = 'default'
                    JOIN type ct1 ON ct1.id = cp.primary_type_id
                    LEFT JOIN type ct2 ON ct2.id = cp.secondary_type_id
                    WHERE cs.evolution_chain_id = s.evolution_chain_id
                ),
                -- How each one evolves into the next.
                'links', (
                    SELECT coalesce(json_agg(json_build_object(
                        'from', e.from_species_id, 'to', e.to_species_id, 'trigger', e.trigger, 'minLevel', e.min_level,
                        'item', CASE WHEN i.id IS NOT NULL THEN json_build_object('slug', i.slug, 'name', it.name, 'sprite', media_path(i.sprite_url, 'full')) END,
                        'heldItem', CASE WHEN h.id IS NOT NULL THEN json_build_object('slug', h.slug, 'name', ht.name, 'sprite', media_path(h.sprite_url, 'full')) END,
                        'knownMove', CASE WHEN m.id IS NOT NULL THEN json_build_object('slug', m.slug, 'name', mt.name) END,
                        'conditions', e.conditions
                    ) ORDER BY e.from_species_id, e.to_species_id, e.position), '[]')
                    FROM evolution e
                    JOIN species fs ON fs.id = e.from_species_id
                    LEFT JOIN item i ON i.id = e.item_id
                    LEFT JOIN item_translation it ON it.item_id = i.id AND it.locale = :locale
                    LEFT JOIN item h ON h.id = e.held_item_id
                    LEFT JOIN item_translation ht ON ht.item_id = h.id AND ht.locale = :locale
                    LEFT JOIN move m ON m.id = e.known_move_id
                    LEFT JOIN move_translation mt ON mt.move_id = m.id AND mt.locale = :locale
                    WHERE fs.evolution_chain_id = s.evolution_chain_id
                )
            ),
            -- A form without moves of its own (Gigantamax) knows those of its default form.
            'moves', json_build_object(
                'game', mp.moves_version_group,
                'from', CASE WHEN mp.id <> p.id THEN mpt.name END,
                'list', (
                    SELECT coalesce(json_agg(json_build_object(
                        'slug', m.slug, 'name', mt.name, 'description', mt.description, 'type', mty.slug,
                        'category', m.damage_class, 'power', m.power, 'accuracy', m.accuracy, 'pp', m.pp,
                        'priority', m.priority, 'method', pm.method, 'level', pm.level
                    ) ORDER BY array_position(ARRAY['level-up', 'machine', 'egg', 'tutor', 'other']::varchar[], pm.method), pm.level, mt.name), '[]')
                    FROM pokemon_move pm
                    JOIN move m ON m.id = pm.move_id
                    JOIN move_translation mt ON mt.move_id = m.id AND mt.locale = :locale
                    JOIN type mty ON mty.id = m.type_id
                    WHERE pm.pokemon_id = mp.id
                )
            ),
            'previous', (
                SELECT json_build_object('id', ps.id, 'slug', ps.slug, 'name', pst.name)
                FROM species ps JOIN species_translation pst ON pst.species_id = ps.id AND pst.locale = :locale
                WHERE ps.id < s.id ORDER BY ps.id DESC LIMIT 1
            ),
            'next', (
                SELECT json_build_object('id', ns.id, 'slug', ns.slug, 'name', nst.name)
                FROM species ns JOIN species_translation nst ON nst.species_id = ns.id AND nst.locale = :locale
                WHERE ns.id > s.id ORDER BY ns.id LIMIT 1
            )
        )
        FROM pokemon p
        JOIN species s ON s.id = p.species_id
        JOIN pokemon_translation pt ON pt.pokemon_id = p.id AND pt.locale = :locale
        JOIN species_translation st ON st.species_id = s.id AND st.locale = :locale
        JOIN type t1 ON t1.id = p.primary_type_id
        LEFT JOIN type t2 ON t2.id = p.secondary_type_id
        LEFT JOIN item fi ON fi.id = p.form_item_id
        LEFT JOIN item_translation fit ON fit.item_id = fi.id AND fit.locale = :locale
        LEFT JOIN move fm ON fm.id = p.form_move_id
        LEFT JOIN move_translation fmt ON fmt.move_id = fm.id AND fmt.locale = :locale
        JOIN pokemon mp ON mp.id = CASE
            WHEN p.moves_version_group IS NOT NULL THEN p.id
            ELSE coalesce((SELECT d.id FROM pokemon d WHERE d.species_id = p.species_id AND d.form_kind = 'default'), p.id)
        END
        JOIN pokemon_translation mpt ON mpt.pokemon_id = mp.id AND mpt.locale = :locale
        WHERE p.id = :id
        SQL;

    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * @return string|null JSON, or null when there is no such Pokémon
     */
    public function json(int $id, Locale $locale): ?string
    {
        $json = $this->connection->fetchOne(self::SQL, ['id' => $id, 'locale' => $locale->value]);

        return \is_string($json) ? $json : null;
    }
}
