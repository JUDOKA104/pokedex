<?php

declare(strict_types=1);

namespace App\Query;

use App\Entity\User;
use Doctrine\DBAL\Connection;
use Symfony\Component\Uid\Uuid;
use UnexpectedValueException;

/**
 * Teams, as JSON written by PostgreSQL. A member is the identifier of a Pokémon: the web app already has
 * the Pokédex index, with its names, types and images.
 */
final readonly class TeamQuery
{
    private const string TEAM = <<<'SQL'
        json_build_object(
            'id', t.id,
            'name', t.name,
            'members', coalesce((SELECT json_agg(m.pokemon_id ORDER BY m.position) FROM team_member m WHERE m.team_id = t.id), '[]'),
            'shareToken', t.share_token,
            'createdAt', t.created_at,
            'updatedAt', t.updated_at
        )
        SQL;

    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * The teams of an account, the last changed first.
     */
    public function ofOwner(User $owner): string
    {
        $json = $this->connection->fetchOne(
            \sprintf("SELECT coalesce(json_agg(%s ORDER BY t.updated_at DESC, t.id DESC), '[]') FROM team t WHERE t.owner_id = ?", self::TEAM),
            [$owner->id],
        );

        return \is_string($json) ? $json : throw new UnexpectedValueException('The team query returns JSON.');
    }

    public function one(Uuid $id): ?string
    {
        $json = $this->connection->fetchOne(\sprintf('SELECT %s FROM team t WHERE t.id = ?', self::TEAM), [$id->toRfc4122()]);

        return \is_string($json) ? $json : null;
    }

    /**
     * A shared team, for anyone with its link: without its owner, nor the token, which the link already holds.
     * The teams of a suspended account are hidden.
     */
    public function shared(string $token): ?string
    {
        $json = $this->connection->fetchOne(
            "SELECT json_build_object('name', t.name, 'members', coalesce((SELECT json_agg(m.pokemon_id ORDER BY m.position) FROM team_member m WHERE m.team_id = t.id), '[]'), 'updatedAt', t.updated_at) FROM team t JOIN app_user u ON u.id = t.owner_id WHERE t.share_token = ? AND u.suspended_at IS NULL",
            [$token],
        );

        return \is_string($json) ? $json : null;
    }
}
