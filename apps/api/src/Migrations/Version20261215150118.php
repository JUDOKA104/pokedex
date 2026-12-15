<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * The texts of the Pokédex move to one table per resource, with a row per language (fr, en…): the French
 * texts already imported are kept, the next import adds the others. The dataset table keeps the version
 * of the data, which the API turns into HTTP cache keys.
 */
final class Version20261215150118 extends AbstractMigration
{
    /** The tables whose texts move, with their key and the text columns. */
    private const array TEXTS = [
        'species' => ['species_id', ['name', 'genus', 'description']],
        'pokemon' => ['pokemon_id', ['name', 'form_name']],
        'type' => ['type_id', ['name']],
        'ability' => ['ability_id', ['name', 'description']],
        'move' => ['move_id', ['name', 'description']],
        'item' => ['item_id', ['name']],
        'egg_group' => ['egg_group_id', ['name']],
    ];

    public function getDescription(): string
    {
        return 'Moves the Pokédex texts to one table per resource and language, and versions the data';
    }

    public function up(Schema $schema): void
    {
        $this->createTranslations();
        foreach (self::TEXTS as $table => [$key, $columns]) {
            $this->addSql(\sprintf(
                "INSERT INTO %1\$s_translation (%2\$s, locale, %3\$s) SELECT id, 'fr', %3\$s FROM %1\$s",
                $table,
                $key,
                implode(', ', $columns),
            ));
            foreach ($columns as $column) {
                $this->addSql(\sprintf('ALTER TABLE %s DROP %s', $table, $column));
            }
        }

        $this->addSql(<<<'SQL'
                CREATE TABLE dataset (
                    name VARCHAR(30) NOT NULL,
                    updated_at TIMESTAMP(0) WITH TIME ZONE NOT NULL,
                    PRIMARY KEY (name)
                )
            SQL);
        $this->addSql("INSERT INTO dataset (name, updated_at) SELECT 'pokedex', now() WHERE EXISTS (SELECT FROM species)");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE dataset');
        foreach (self::TEXTS as $table => [$key, $columns]) {
            foreach ($columns as $column) {
                $this->addSql(\sprintf('ALTER TABLE %s ADD %s %s', $table, $column, 'description' === $column ? 'TEXT' : 'VARCHAR(80)'));
            }
            $this->addSql(\sprintf(
                "UPDATE %1\$s t SET (%3\$s) = (SELECT %3\$s FROM %1\$s_translation x WHERE x.%2\$s = t.id AND x.locale = 'fr')",
                $table,
                $key,
                implode(', ', $columns),
            ));
            $this->addSql(\sprintf('UPDATE %s SET name = slug WHERE name IS NULL', $table));
            $this->addSql(\sprintf('ALTER TABLE %s ALTER name SET NOT NULL', $table));
            $this->addSql(\sprintf('DROP TABLE %s_translation', $table));
        }
    }

    private function createTranslations(): void
    {
        $this->addSql(<<<'SQL'
                CREATE TABLE species_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(60) NOT NULL,
                    genus VARCHAR(60) DEFAULT NULL,
                    description TEXT DEFAULT NULL,
                    species_id SMALLINT NOT NULL,
                    PRIMARY KEY (species_id, locale)
                )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE pokemon_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(80) NOT NULL,
                    form_name VARCHAR(60) DEFAULT NULL,
                    pokemon_id SMALLINT NOT NULL,
                    PRIMARY KEY (pokemon_id, locale)
                )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE type_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(30) NOT NULL,
                    type_id SMALLINT NOT NULL,
                    PRIMARY KEY (type_id, locale)
                )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE ability_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(60) NOT NULL,
                    description TEXT DEFAULT NULL,
                    ability_id SMALLINT NOT NULL,
                    PRIMARY KEY (ability_id, locale)
                )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE move_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(60) NOT NULL,
                    description TEXT DEFAULT NULL,
                    move_id SMALLINT NOT NULL,
                    PRIMARY KEY (move_id, locale)
                )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE item_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(60) NOT NULL,
                    item_id SMALLINT NOT NULL,
                    PRIMARY KEY (item_id, locale)
                )
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE egg_group_translation (
                    locale VARCHAR(8) NOT NULL,
                    name VARCHAR(30) NOT NULL,
                    egg_group_id SMALLINT NOT NULL,
                    PRIMARY KEY (egg_group_id, locale)
                )
            SQL);
        $this->addSql('CREATE INDEX IDX_F5376A33B2A1D860 ON species_translation (species_id)');
        $this->addSql('CREATE INDEX IDX_3768FCC42FE71C3E ON pokemon_translation (pokemon_id)');
        $this->addSql('CREATE INDEX IDX_FF7092FEC54C8C93 ON type_translation (type_id)');
        $this->addSql('CREATE INDEX IDX_63A6D4048016D8B2 ON ability_translation (ability_id)');
        $this->addSql('CREATE INDEX IDX_5A76A2B56DC541A8 ON move_translation (move_id)');
        $this->addSql('CREATE INDEX IDX_54011D59126F525E ON item_translation (item_id)');
        $this->addSql('CREATE INDEX IDX_7A934E7DB76DC94C ON egg_group_translation (egg_group_id)');
        $this->addSql('ALTER TABLE species_translation ADD CONSTRAINT FK_F5376A33B2A1D860 FOREIGN KEY (species_id) REFERENCES species (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE pokemon_translation ADD CONSTRAINT FK_3768FCC42FE71C3E FOREIGN KEY (pokemon_id) REFERENCES pokemon (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE type_translation ADD CONSTRAINT FK_FF7092FEC54C8C93 FOREIGN KEY (type_id) REFERENCES type (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE ability_translation ADD CONSTRAINT FK_63A6D4048016D8B2 FOREIGN KEY (ability_id) REFERENCES ability (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE move_translation ADD CONSTRAINT FK_5A76A2B56DC541A8 FOREIGN KEY (move_id) REFERENCES move (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE item_translation ADD CONSTRAINT FK_54011D59126F525E FOREIGN KEY (item_id) REFERENCES item (id) ON DELETE CASCADE');
        $this->addSql('ALTER TABLE egg_group_translation ADD CONSTRAINT FK_7A934E7DB76DC94C FOREIGN KEY (egg_group_id) REFERENCES egg_group (id) ON DELETE CASCADE');
    }
}
