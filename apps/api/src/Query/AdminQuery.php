<?php

declare(strict_types=1);

namespace App\Query;

use Doctrine\DBAL\Connection;
use UnexpectedValueException;

/**
 * What the administration shows, as JSON written by PostgreSQL. The lists come by pages of twenty, the
 * latest first: {"items": […], "total": 42, "page": 1, "pageSize": 20}.
 */
final readonly class AdminQuery
{
    public const int PAGE_SIZE = 20;

    private const string ADMIN = <<<'SQL'
        '["ROLE_ADMIN"]'::jsonb
        SQL;

    public function __construct(
        private Connection $connection,
    ) {
    }

    public function stats(): string
    {
        return $this->json(\sprintf(<<<'SQL'
            SELECT json_build_object(
                'accounts', (SELECT count(*) FROM app_user),
                'newThisWeek', (SELECT count(*) FROM app_user WHERE created_at > now() - INTERVAL '7 days'),
                'activeThisWeek', (SELECT count(*) FROM app_user WHERE last_signed_in_at > now() - INTERVAL '7 days'),
                'twoFactor', (SELECT count(*) FROM app_user WHERE two_factor_enabled_at IS NOT NULL),
                'suspended', (SELECT count(*) FROM app_user WHERE suspended_at IS NOT NULL),
                'admins', (SELECT count(*) FROM app_user WHERE roles @> %s),
                'teams', (SELECT count(*) FROM team),
                'sharedTeams', (SELECT count(*) FROM team WHERE share_token IS NOT NULL)
            )
            SQL, self::ADMIN));
    }

    /**
     * @param string $search part of an email, or empty for every account
     */
    public function accounts(string $search, int $page): string
    {
        // The search is a piece of text, never a pattern: % and _ typed are searched as such.
        $pattern = '%'.addcslashes(mb_strtolower($search), '%_\\').'%';

        return $this->json(\sprintf(<<<'SQL'
            WITH found AS (SELECT * FROM app_user WHERE email LIKE :pattern)
            SELECT json_build_object(
                'total', (SELECT count(*) FROM found),
                'page', :page::int,
                'pageSize', :size::int,
                'items', coalesce((
                    SELECT json_agg(json_build_object(
                        'id', u.id,
                        'email', u.email,
                        'createdAt', u.created_at,
                        'lastSignedInAt', u.last_signed_in_at,
                        'admin', u.roles @> %s,
                        'twoFactor', u.two_factor_enabled_at IS NOT NULL,
                        'suspended', u.suspended_at IS NOT NULL,
                        'teams', (SELECT count(*) FROM team t WHERE t.owner_id = u.id)
                    ) ORDER BY u.created_at DESC, u.id DESC)
                    FROM (SELECT * FROM found ORDER BY created_at DESC, id DESC LIMIT :size OFFSET :offset) u
                ), '[]')
            )
            SQL, self::ADMIN), ['pattern' => $pattern, ...self::window($page)]);
    }

    /**
     * The teams anyone with the link can see: what a moderator checks.
     */
    public function sharedTeams(int $page): string
    {
        return $this->json(<<<'SQL'
            SELECT json_build_object(
                'total', (SELECT count(*) FROM team WHERE share_token IS NOT NULL),
                'page', :page::int,
                'pageSize', :size::int,
                'items', coalesce((
                    SELECT json_agg(json_build_object(
                        'id', t.id,
                        'name', t.name,
                        'owner', u.email,
                        'ownerSuspended', u.suspended_at IS NOT NULL,
                        'members', coalesce((SELECT json_agg(m.pokemon_id ORDER BY m.position) FROM team_member m WHERE m.team_id = t.id), '[]'),
                        'shareToken', t.share_token,
                        'updatedAt', t.updated_at
                    ) ORDER BY t.updated_at DESC, t.id DESC)
                    FROM (SELECT * FROM team WHERE share_token IS NOT NULL ORDER BY updated_at DESC, id DESC LIMIT :size OFFSET :offset) t
                    JOIN app_user u ON u.id = t.owner_id
                ), '[]')
            )
            SQL, self::window($page));
    }

    public function journal(int $page): string
    {
        return $this->json(<<<'SQL'
            SELECT json_build_object(
                'total', (SELECT count(*) FROM admin_action),
                'page', :page::int,
                'pageSize', :size::int,
                'items', coalesce((
                    SELECT json_agg(json_build_object('admin', a.admin, 'kind', a.kind, 'target', a.target, 'detail', a.detail, 'createdAt', a.created_at) ORDER BY a.created_at DESC, a.id DESC)
                    FROM (SELECT * FROM admin_action ORDER BY created_at DESC, id DESC LIMIT :size OFFSET :offset) a
                ), '[]')
            )
            SQL, self::window($page));
    }

    /**
     * @return array{page: int, size: int, offset: int}
     */
    private static function window(int $page): array
    {
        return ['page' => $page, 'size' => self::PAGE_SIZE, 'offset' => ($page - 1) * self::PAGE_SIZE];
    }

    /**
     * @param array<string, int|string> $parameters
     */
    private function json(string $sql, array $parameters = []): string
    {
        $json = $this->connection->fetchOne($sql, $parameters);

        return \is_string($json) ? $json : throw new UnexpectedValueException('The admin queries return JSON.');
    }
}
