<?php

declare(strict_types=1);

namespace App\Query;

use App\Enum\Locale;
use Doctrine\DBAL\Connection;

/**
 * What the pages of the site need before the web app runs: the text of a Pokémon page, the list for the sitemap.
 */
final readonly class PageQuery
{
    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * The artwork is the one of the media pipeline (/media/…) once made, its source before.
     *
     * @return array{name: string, number: int, genus: ?string, description: ?string, artwork: ?string}|null
     */
    public function pokemon(string $slug, Locale $locale): ?array
    {
        /** @var array{name: string, number: int, genus: ?string, description: ?string, artwork: ?string}|false $row */
        $row = $this->connection->fetchAssociative(<<<'SQL'
                SELECT pt.name, p.species_id AS number, st.genus, st.description, media_path(p.sprite_artwork, 'full') AS artwork
                FROM pokemon p
                JOIN pokemon_translation pt ON pt.pokemon_id = p.id AND pt.locale = :locale
                JOIN species_translation st ON st.species_id = p.species_id AND st.locale = :locale
                WHERE p.slug = :slug
            SQL, ['slug' => $slug, 'locale' => $locale->value]);

        return false === $row ? null : $row;
    }

    /**
     * Every Pokémon page, in the order of the Pokédex.
     *
     * @return list<string>
     */
    public function slugs(): array
    {
        /** @var list<string> */
        return $this->connection->fetchFirstColumn('SELECT slug FROM pokemon ORDER BY species_id, id');
    }
}
