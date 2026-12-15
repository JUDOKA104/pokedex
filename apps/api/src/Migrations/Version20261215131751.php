<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * The Pokédex, as imported from PokéAPI by "pokeapi:import". The CHECK constraints are written by hand:
 * Doctrine does not generate them, and ignores them when it compares the schema with the entities.
 */
final class Version20261215131751 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Creates the Pokédex tables: species, Pokémon forms, types, abilities, moves and evolutions';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(<<<'SQL'
                CREATE TABLE ability (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(50) NOT NULL,
                    name VARCHAR(50) NOT NULL,
                    description TEXT DEFAULT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_35CFEE3C989D9B62 ON ability (slug)');
        $this->addSql(<<<'SQL'
                CREATE TABLE egg_group (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(20) NOT NULL,
                    name VARCHAR(30) NOT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_32F80276989D9B62 ON egg_group (slug)');
        $this->addSql(<<<'SQL'
                CREATE TABLE evolution (
                    position SMALLINT NOT NULL,
                    trigger VARCHAR(30) NOT NULL,
                    min_level SMALLINT DEFAULT NULL,
                    conditions JSONB NOT NULL,
                    from_species_id SMALLINT NOT NULL,
                    to_species_id SMALLINT NOT NULL,
                    item_id SMALLINT DEFAULT NULL,
                    held_item_id SMALLINT DEFAULT NULL,
                    known_move_id SMALLINT DEFAULT NULL,
                    PRIMARY KEY (
                        from_species_id, to_species_id, position
                    )
                )
            SQL);
        $this->addSql('CREATE INDEX IDX_420C289399051E67 ON evolution (from_species_id)');
        $this->addSql('CREATE INDEX IDX_420C289395923A1D ON evolution (to_species_id)');
        $this->addSql('CREATE INDEX IDX_420C2893126F525E ON evolution (item_id)');
        $this->addSql('CREATE INDEX IDX_420C2893BD59BEFF ON evolution (held_item_id)');
        $this->addSql('CREATE INDEX IDX_420C2893189A45FC ON evolution (known_move_id)');
        $this->addSql(<<<'SQL'
                CREATE TABLE item (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(60) NOT NULL,
                    name VARCHAR(60) NOT NULL,
                    sprite_url VARCHAR(255) DEFAULT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_1F1B251E989D9B62 ON item (slug)');
        $this->addSql(<<<'SQL'
                CREATE TABLE move (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(50) NOT NULL,
                    name VARCHAR(50) NOT NULL,
                    description TEXT DEFAULT NULL,
                    damage_class VARCHAR(10) NOT NULL,
                    power SMALLINT DEFAULT NULL,
                    accuracy SMALLINT DEFAULT NULL,
                    pp SMALLINT DEFAULT NULL,
                    priority SMALLINT NOT NULL,
                    generation SMALLINT NOT NULL,
                    type_id SMALLINT NOT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_EF3E3778989D9B62 ON move (slug)');
        $this->addSql('CREATE INDEX IDX_EF3E3778C54C8C93 ON move (type_id)');
        $this->addSql(<<<'SQL'
                CREATE TABLE pokemon (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(50) NOT NULL,
                    name VARCHAR(80) NOT NULL,
                    form_name VARCHAR(50) DEFAULT NULL,
                    form_kind VARCHAR(12) NOT NULL,
                    is_battle_only BOOLEAN NOT NULL,
                    height SMALLINT NOT NULL,
                    weight SMALLINT NOT NULL,
                    base_experience SMALLINT DEFAULT NULL,
                    cry_url VARCHAR(255) DEFAULT NULL,
                    cry_legacy_url VARCHAR(255) DEFAULT NULL,
                    moves_version_group VARCHAR(40) DEFAULT NULL,
                    stat_hp SMALLINT NOT NULL,
                    stat_attack SMALLINT NOT NULL,
                    stat_defense SMALLINT NOT NULL,
                    stat_special_attack SMALLINT NOT NULL,
                    stat_special_defense SMALLINT NOT NULL,
                    stat_speed SMALLINT NOT NULL,
                    effort_hp SMALLINT NOT NULL,
                    effort_attack SMALLINT NOT NULL,
                    effort_defense SMALLINT NOT NULL,
                    effort_special_attack SMALLINT NOT NULL,
                    effort_special_defense SMALLINT NOT NULL,
                    effort_speed SMALLINT NOT NULL,
                    sprite_artwork VARCHAR(255) DEFAULT NULL,
                    sprite_artwork_shiny VARCHAR(255) DEFAULT NULL,
                    sprite_home VARCHAR(255) DEFAULT NULL,
                    sprite_home_shiny VARCHAR(255) DEFAULT NULL,
                    sprite_animated VARCHAR(255) DEFAULT NULL,
                    sprite_animated_back VARCHAR(255) DEFAULT NULL,
                    sprite_animated_shiny VARCHAR(255) DEFAULT NULL,
                    sprite_animated_back_shiny VARCHAR(255) DEFAULT NULL,
                    sprite_pixel VARCHAR(255) DEFAULT NULL,
                    species_id SMALLINT NOT NULL,
                    primary_type_id SMALLINT NOT NULL,
                    secondary_type_id SMALLINT DEFAULT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_62DC90F3989D9B62 ON pokemon (slug)');
        $this->addSql('CREATE INDEX IDX_62DC90F3B2A1D860 ON pokemon (species_id)');
        $this->addSql('CREATE INDEX IDX_62DC90F3ED5C8A7 ON pokemon (primary_type_id)');
        $this->addSql('CREATE INDEX IDX_62DC90F3527A53 ON pokemon (secondary_type_id)');
        $this->addSql('COMMENT ON COLUMN pokemon.height IS \'In decimetres\'');
        $this->addSql('COMMENT ON COLUMN pokemon.weight IS \'In hectograms\'');
        $this->addSql(<<<'SQL'
                CREATE TABLE pokemon_ability (
                    slot SMALLINT NOT NULL,
                    is_hidden BOOLEAN NOT NULL,
                    pokemon_id SMALLINT NOT NULL,
                    ability_id SMALLINT NOT NULL,
                    PRIMARY KEY (pokemon_id, slot)
                )
            SQL);
        $this->addSql('CREATE INDEX IDX_59A592AD2FE71C3E ON pokemon_ability (pokemon_id)');
        $this->addSql('CREATE INDEX IDX_59A592AD8016D8B2 ON pokemon_ability (ability_id)');
        $this->addSql(<<<'SQL'
                CREATE TABLE pokemon_move (
                    method VARCHAR(10) NOT NULL,
                    level SMALLINT NOT NULL,
                    pokemon_id SMALLINT NOT NULL,
                    move_id SMALLINT NOT NULL,
                    PRIMARY KEY (pokemon_id, move_id, method)
                )
            SQL);
        $this->addSql('CREATE INDEX IDX_D397493B2FE71C3E ON pokemon_move (pokemon_id)');
        $this->addSql('CREATE INDEX IDX_D397493B6DC541A8 ON pokemon_move (move_id)');
        $this->addSql(<<<'SQL'
                COMMENT ON COLUMN pokemon_move.level IS 'Level for level-up, 0 when learnt on evolving or by another method'
            SQL);
        $this->addSql(<<<'SQL'
                CREATE TABLE species (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(50) NOT NULL,
                    name VARCHAR(50) NOT NULL,
                    genus VARCHAR(50) DEFAULT NULL,
                    description TEXT DEFAULT NULL,
                    generation SMALLINT NOT NULL,
                    color VARCHAR(10) NOT NULL,
                    growth_rate VARCHAR(30) NOT NULL,
                    gender_rate SMALLINT DEFAULT NULL,
                    capture_rate SMALLINT NOT NULL,
                    base_happiness SMALLINT DEFAULT NULL,
                    hatch_counter SMALLINT DEFAULT NULL,
                    is_baby BOOLEAN NOT NULL,
                    is_legendary BOOLEAN NOT NULL,
                    is_mythical BOOLEAN NOT NULL,
                    evolution_chain_id SMALLINT NOT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_A50FF712989D9B62 ON species (slug)');
        $this->addSql('CREATE INDEX species_evolution_chain_idx ON species (evolution_chain_id)');
        $this->addSql('COMMENT ON COLUMN species.gender_rate IS \'Share of females in eighths, null when genderless\'');
        $this->addSql(<<<'SQL'
                CREATE TABLE species_egg_group (
                    species_id SMALLINT NOT NULL,
                    egg_group_id SMALLINT NOT NULL,
                    PRIMARY KEY (species_id, egg_group_id)
                )
            SQL);
        $this->addSql('CREATE INDEX IDX_621BB288B2A1D860 ON species_egg_group (species_id)');
        $this->addSql('CREATE INDEX IDX_621BB288B76DC94C ON species_egg_group (egg_group_id)');
        $this->addSql(<<<'SQL'
                CREATE TABLE type (
                    id SMALLINT NOT NULL,
                    slug VARCHAR(20) NOT NULL,
                    name VARCHAR(30) NOT NULL,
                    icon_url VARCHAR(255) DEFAULT NULL,
                    PRIMARY KEY (id)
                )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_8CDE5729989D9B62 ON type (slug)');
        $this->addSql(<<<'SQL'
                CREATE TABLE type_efficacy (
                    factor SMALLINT NOT NULL,
                    attacking_type_id SMALLINT NOT NULL,
                    defending_type_id SMALLINT NOT NULL,
                    PRIMARY KEY (
                        attacking_type_id, defending_type_id
                    )
                )
            SQL);
        $this->addSql('CREATE INDEX IDX_95B0DEE84963FFFC ON type_efficacy (attacking_type_id)');
        $this->addSql('CREATE INDEX IDX_95B0DEE83572E2B5 ON type_efficacy (defending_type_id)');
        $this->addSql('COMMENT ON COLUMN type_efficacy.factor IS \'Damage in percent: 0, 50, 100 or 200\'');
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    evolution
                ADD
                    CONSTRAINT FK_420C289399051E67 FOREIGN KEY (from_species_id) REFERENCES species (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    evolution
                ADD
                    CONSTRAINT FK_420C289395923A1D FOREIGN KEY (to_species_id) REFERENCES species (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    evolution
                ADD
                    CONSTRAINT FK_420C2893126F525E FOREIGN KEY (item_id) REFERENCES item (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    evolution
                ADD
                    CONSTRAINT FK_420C2893BD59BEFF FOREIGN KEY (held_item_id) REFERENCES item (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    evolution
                ADD
                    CONSTRAINT FK_420C2893189A45FC FOREIGN KEY (known_move_id) REFERENCES move (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    move
                ADD
                    CONSTRAINT FK_EF3E3778C54C8C93 FOREIGN KEY (type_id) REFERENCES type (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon
                ADD
                    CONSTRAINT FK_62DC90F3B2A1D860 FOREIGN KEY (species_id) REFERENCES species (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon
                ADD
                    CONSTRAINT FK_62DC90F3ED5C8A7 FOREIGN KEY (primary_type_id) REFERENCES type (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon
                ADD
                    CONSTRAINT FK_62DC90F3527A53 FOREIGN KEY (secondary_type_id) REFERENCES type (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon_ability
                ADD
                    CONSTRAINT FK_59A592AD2FE71C3E FOREIGN KEY (pokemon_id) REFERENCES pokemon (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon_ability
                ADD
                    CONSTRAINT FK_59A592AD8016D8B2 FOREIGN KEY (ability_id) REFERENCES ability (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon_move
                ADD
                    CONSTRAINT FK_D397493B2FE71C3E FOREIGN KEY (pokemon_id) REFERENCES pokemon (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    pokemon_move
                ADD
                    CONSTRAINT FK_D397493B6DC541A8 FOREIGN KEY (move_id) REFERENCES move (id)
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    species_egg_group
                ADD
                    CONSTRAINT FK_621BB288B2A1D860 FOREIGN KEY (species_id) REFERENCES species (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    species_egg_group
                ADD
                    CONSTRAINT FK_621BB288B76DC94C FOREIGN KEY (egg_group_id) REFERENCES egg_group (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    type_efficacy
                ADD
                    CONSTRAINT FK_95B0DEE84963FFFC FOREIGN KEY (attacking_type_id) REFERENCES type (id) ON DELETE CASCADE
            SQL);
        $this->addSql(<<<'SQL'
                ALTER TABLE
                    type_efficacy
                ADD
                    CONSTRAINT FK_95B0DEE83572E2B5 FOREIGN KEY (defending_type_id) REFERENCES type (id) ON DELETE CASCADE
            SQL);

        // Values the entities restrict, enforced by the database as well.
        $this->addSql("ALTER TABLE pokemon ADD CONSTRAINT pokemon_form_kind_check CHECK (form_kind IN ('default', 'regional', 'mega', 'gigantamax', 'other'))");
        $this->addSql("ALTER TABLE move ADD CONSTRAINT move_damage_class_check CHECK (damage_class IN ('physical', 'special', 'status'))");
        $this->addSql("ALTER TABLE pokemon_move ADD CONSTRAINT pokemon_move_method_check CHECK (method IN ('level-up', 'machine', 'egg', 'tutor', 'other'))");
        $this->addSql('ALTER TABLE pokemon_move ADD CONSTRAINT pokemon_move_level_check CHECK (level BETWEEN 0 AND 100)');
        $this->addSql('ALTER TABLE pokemon_ability ADD CONSTRAINT pokemon_ability_slot_check CHECK (slot BETWEEN 1 AND 3)');
        $this->addSql('ALTER TABLE type_efficacy ADD CONSTRAINT type_efficacy_factor_check CHECK (factor IN (0, 50, 100, 200))');
        $this->addSql('ALTER TABLE species ADD CONSTRAINT species_gender_rate_check CHECK (gender_rate BETWEEN 0 AND 8)');
        $this->addSql("ALTER TABLE evolution ADD CONSTRAINT evolution_conditions_check CHECK (jsonb_typeof(conditions) = 'object')");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE evolution, type_efficacy, pokemon_move, pokemon_ability, pokemon, species_egg_group, species, move, ability, item, egg_group, type');
    }
}
