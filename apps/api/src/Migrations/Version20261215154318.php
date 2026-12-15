<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * The files of the media pipeline, and two functions that give the address the site serves for a source
 * of PokéAPI: the file made from it, or the source itself while the pipeline has not processed it.
 *
 * - media_path(source, variant): the address, for the lists (the Pokédex index);
 * - media_image(source, variant): {"src", "width", "height"}, for the page of a Pokémon.
 *
 * Without the variant asked, they take the other one: a pixel sprite only has its "full" size.
 */
final class Version20261215154318 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Records the files of the media pipeline, and serves their addresses';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(<<<'SQL'
                CREATE TABLE media_file (
                    source_url VARCHAR(255) NOT NULL,
                    variant VARCHAR(8) NOT NULL,
                    path VARCHAR(160) NOT NULL,
                    width SMALLINT DEFAULT NULL,
                    height SMALLINT DEFAULT NULL,
                    PRIMARY KEY (source_url, variant),
                    CONSTRAINT media_file_variant_check CHECK (variant IN ('thumb', 'full')),
                    CONSTRAINT media_file_path_check CHECK (path LIKE '/media/%'),
                    CONSTRAINT media_file_size_check CHECK ((width IS NULL) = (height IS NULL) AND width > 0 AND height > 0)
                )
            SQL);

        // SQL bodies: PostgreSQL inlines them in the queries, and keeps media_file from being dropped under them.
        $this->addSql(<<<'SQL'
                CREATE FUNCTION media_path(source TEXT, wanted TEXT) RETURNS TEXT
                    LANGUAGE sql STABLE PARALLEL SAFE
                    RETURN coalesce(
                        (SELECT m.path FROM media_file m WHERE m.source_url = source ORDER BY m.variant = wanted DESC LIMIT 1),
                        source
                    )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE FUNCTION media_image(source TEXT, wanted TEXT) RETURNS JSON
                    LANGUAGE sql STABLE PARALLEL SAFE
                    RETURN CASE WHEN source IS NOT NULL THEN coalesce(
                        (
                            SELECT json_build_object('src', m.path, 'width', m.width, 'height', m.height)
                            FROM media_file m WHERE m.source_url = source ORDER BY m.variant = wanted DESC LIMIT 1
                        ),
                        json_build_object('src', source, 'width', NULL, 'height', NULL)
                    ) END
            SQL);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP FUNCTION media_image(TEXT, TEXT), media_path(TEXT, TEXT)');
        $this->addSql('DROP TABLE media_file');
    }
}
