<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\AdminActionKind;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * What an administrator did, and to whom: the journal of the administration. Emails and names are copied,
 * not linked: the journal outlives the accounts and teams it names. The API may only add a row, and not
 * choose its number or date (AppRoleCommand::APPENDED_COLUMNS): the database sets them.
 */
#[ORM\Entity]
#[ORM\Table(name: 'admin_action')]
#[ORM\Index(name: 'admin_action_created_at', columns: ['created_at'])]
class AdminAction
{
    /** Who acts from the console: the one who runs it on the server. */
    public const string CONSOLE = 'console';

    #[ORM\Id]
    #[ORM\GeneratedValue(strategy: 'IDENTITY')]
    #[ORM\Column]
    public private(set) ?int $id = null;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, insertable: false, updatable: false, options: ['default' => 'CURRENT_TIMESTAMP'], generated: 'INSERT')]
    public private(set) DateTimeImmutable $createdAt;

    public function __construct(
        /** The account of the administrator, null from the console. */
        #[ORM\Column(nullable: true)]
        public private(set) ?int $adminId,
        /** Its email at the time, or "console". */
        #[ORM\Column(length: 180)]
        public private(set) string $admin,
        #[ORM\Column(length: 32, enumType: AdminActionKind::class)]
        public private(set) AdminActionKind $kind,
        /** The email of the account, or of the owner of the team. */
        #[ORM\Column(length: 180)]
        public private(set) string $target,
        /** The name of the team, for a link taken down. */
        #[ORM\Column(length: Team::MAX_NAME_LENGTH, nullable: true)]
        public private(set) ?string $detail = null,
    ) {
    }
}
