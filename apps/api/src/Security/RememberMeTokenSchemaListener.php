<?php

declare(strict_types=1);

namespace App\Security;

use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Tools\Event\GenerateSchemaEventArgs;
use Doctrine\ORM\Tools\ToolEvents;
use Symfony\Bridge\Doctrine\SchemaListener\AbstractSchemaListener;
use Symfony\Bridge\Doctrine\Security\RememberMe\DoctrineTokenProvider;

/**
 * Keeps rememberme_token in the schema Doctrine compares with the database (migrations, schema:validate).
 * Symfony does so only for its own DoctrineTokenProvider: HashedRememberMeTokens writes the same table.
 */
#[AsDoctrineListener(event: ToolEvents::postGenerateSchema)]
final class RememberMeTokenSchemaListener extends AbstractSchemaListener
{
    public function postGenerateSchema(GenerateSchemaEventArgs $event): void
    {
        if ($this->isPartialSchemaOperation($event)) {
            return;
        }

        $connection = $event->getEntityManager()->getConnection();
        $schema = $event->getSchema();
        $tokens = new DoctrineTokenProvider($connection);
        $schema = $this->filterSchemaChanges($schema, $connection, static fn () => $tokens->configureSchema($schema, $connection, static fn (): bool => true));

        $event->setSchema($schema);
    }
}
