<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\TeamRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * A team of up to six Pokémon, saved by an account. Its members are in TeamMember.
 * Private, unless its owner shares it: anyone with the link can then see it.
 */
#[ORM\Entity(repositoryClass: TeamRepository::class)]
#[ORM\Table(name: 'team')]
class Team
{
    public const int MAX_MEMBERS = 6;

    public const int MAX_NAME_LENGTH = 40;

    /** A UUID v7: unguessable, and in creation order. */
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    public private(set) Uuid $id;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    public private(set) User $owner;

    #[ORM\Column(length: self::MAX_NAME_LENGTH)]
    public private(set) string $name;

    /** The secret of the public link, null while the team is private. */
    #[ORM\Column(length: 32, unique: true, nullable: true)]
    public private(set) ?string $shareToken = null;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    public private(set) DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    public private(set) DateTimeImmutable $updatedAt;

    public function __construct(User $owner, string $name)
    {
        $this->id = Uuid::v7();
        $this->owner = $owner;
        $this->name = $name;
        $this->createdAt = $this->updatedAt = new DateTimeImmutable();
    }

    public function rename(string $name): void
    {
        $this->name = $name;
        $this->touch();
    }

    /**
     * @return string the secret of the public link: 128 random bits, in URL-safe base64
     */
    public function share(): string
    {
        return $this->shareToken ??= rtrim(strtr(base64_encode(random_bytes(16)), '+/', '-_'), '=');
    }

    public function unshare(): void
    {
        $this->shareToken = null;
    }

    public function touch(): void
    {
        $this->updatedAt = new DateTimeImmutable();
    }
}
