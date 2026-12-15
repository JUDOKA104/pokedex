<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * What makes a form appear in battle: the item it holds (a Mega Stone, an orb), or the move it knows.
 */
final class Version20261215212115 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Links each Mega Evolution and Primal Reversion to its item or move';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE pokemon ADD form_item_id SMALLINT DEFAULT NULL');
        $this->addSql('ALTER TABLE pokemon ADD form_move_id SMALLINT DEFAULT NULL');
        $this->addSql('ALTER TABLE pokemon ADD CONSTRAINT FK_62DC90F323033265 FOREIGN KEY (form_item_id) REFERENCES item (id)');
        $this->addSql('ALTER TABLE pokemon ADD CONSTRAINT FK_62DC90F35CA92193 FOREIGN KEY (form_move_id) REFERENCES move (id)');
        $this->addSql('CREATE INDEX IDX_62DC90F323033265 ON pokemon (form_item_id)');
        $this->addSql('CREATE INDEX IDX_62DC90F35CA92193 ON pokemon (form_move_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE pokemon DROP CONSTRAINT FK_62DC90F323033265');
        $this->addSql('ALTER TABLE pokemon DROP CONSTRAINT FK_62DC90F35CA92193');
        $this->addSql('DROP INDEX IDX_62DC90F323033265');
        $this->addSql('DROP INDEX IDX_62DC90F35CA92193');
        $this->addSql('ALTER TABLE pokemon DROP form_item_id');
        $this->addSql('ALTER TABLE pokemon DROP form_move_id');
    }
}
