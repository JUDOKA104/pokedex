<?php

declare(strict_types=1);

namespace App\Service\Media;

use App\Enum\MediaKind;
use Doctrine\DBAL\Connection;
use UnexpectedValueException;

/**
 * The images and cries of the Pokédex, as the media pipeline needs them: each source once, with what
 * it is and a readable name for the files made from it.
 */
final readonly class MediaSources
{
    /** The columns of pokemon that hold a source, with its kind and the end of its name. */
    private const array POKEMON_COLUMNS = [
        'sprite_artwork' => [MediaKind::Artwork, 'artwork'],
        'sprite_artwork_shiny' => [MediaKind::Artwork, 'artwork-shiny'],
        'sprite_home' => [MediaKind::Artwork, 'home'],
        'sprite_home_shiny' => [MediaKind::Artwork, 'home-shiny'],
        'sprite_pixel' => [MediaKind::Sprite, 'pixel'],
        'sprite_animated' => [MediaKind::Animated, 'animated'],
        'sprite_animated_back' => [MediaKind::Animated, 'animated-back'],
        'sprite_animated_shiny' => [MediaKind::Animated, 'animated-shiny'],
        'sprite_animated_back_shiny' => [MediaKind::Animated, 'animated-back-shiny'],
        'cry_url' => [MediaKind::Cry, 'cry'],
        'cry_legacy_url' => [MediaKind::Cry, 'cry-legacy'],
    ];

    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * @return list<array{url: string, kind: string, name: string}> ordered by name
     */
    public function all(): array
    {
        $pokemon = array_map(
            static fn (string $column, array $source): string => \sprintf("(p.%s, '%s', '%s')", $column, $source[0]->value, $source[1]),
            array_keys(self::POKEMON_COLUMNS),
            self::POKEMON_COLUMNS,
        );

        // A source used twice, such as the cry of a form that has none of its own, takes the name of the first.
        $rows = $this->connection->fetchAllAssociative(\sprintf(
            <<<'SQL'
                SELECT url, kind, name FROM (
                    SELECT DISTINCT ON (url) url, kind, name FROM (
                        SELECT p.id AS rank, s.url, s.kind, p.slug || '-' || s.suffix AS name
                        FROM pokemon p CROSS JOIN LATERAL (VALUES %s) AS s (url, kind, suffix)
                        UNION ALL SELECT 100000 + id, icon_url, '%s', 'type-' || slug FROM type
                        UNION ALL SELECT 200000 + id, sprite_url, '%2$s', 'item-' || slug FROM item
                    ) sources
                    WHERE url IS NOT NULL
                    ORDER BY url, rank
                ) distinct_sources
                ORDER BY name
                SQL,
            implode(', ', $pokemon),
            MediaKind::Sprite->value,
        ));

        return array_map(static fn (array $row): array => [
            'url' => self::text($row['url']),
            'kind' => self::text($row['kind']),
            'name' => self::text($row['name']),
        ], $rows);
    }

    private static function text(mixed $value): string
    {
        return \is_string($value) ? $value : throw new UnexpectedValueException('The media sources are text.');
    }
}
