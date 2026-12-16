<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\Locale;
use App\Repository\UserRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use LogicException;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * An account: signs in with its email and password, and owns teams.
 */
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    #[ORM\Id]
    #[ORM\GeneratedValue(strategy: 'IDENTITY')]
    #[ORM\Column]
    public private(set) ?int $id = null;

    /** In lower case: two spellings of the same address are the same account. */
    #[ORM\Column(length: 180, unique: true)]
    public private(set) string $email;

    /** Argon2id hash. */
    #[ORM\Column]
    private string $password;

    /** @var list<string> roles beyond ROLE_USER, such as ROLE_ADMIN */
    #[ORM\Column(type: Types::JSON, options: ['jsonb' => true, 'default' => '[]'])]
    private array $roles = [];

    /** Language of the site for this account. */
    #[ORM\Column(length: 8, enumType: Locale::class)]
    public private(set) Locale $locale;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    public private(set) DateTimeImmutable $createdAt;

    public function __construct(string $email, string $passwordHash, Locale $locale)
    {
        $this->email = self::normalizeEmail($email);
        $this->password = $passwordHash;
        $this->locale = $locale;
        $this->createdAt = new DateTimeImmutable();
    }

    public static function normalizeEmail(string $email): string
    {
        return mb_strtolower(trim($email));
    }

    public function changeEmail(string $email): void
    {
        $this->email = self::normalizeEmail($email);
    }

    public function changePassword(string $passwordHash): void
    {
        $this->password = $passwordHash;
    }

    public function changeLocale(Locale $locale): void
    {
        $this->locale = $locale;
    }

    public function getUserIdentifier(): string
    {
        return '' !== $this->email ? $this->email : throw new LogicException('An account has an email.');
    }

    public function getPassword(): string
    {
        return $this->password;
    }

    /**
     * @return list<string>
     */
    public function getRoles(): array
    {
        return array_values(array_unique(['ROLE_USER', ...$this->roles]));
    }

    /**
     * The account as kept in the session (the user_session table): a fingerprint of the password hash
     * instead of the hash, which a leak of the sessions would otherwise hand over to be cracked. Symfony
     * compares the fingerprint on each request: a password changed elsewhere still ends this session.
     *
     * @return array<mixed>
     */
    public function __serialize(): array
    {
        $data = (array) $this;
        $data["\0".self::class."\0password"] = hash('crc32c', $this->password);

        return $data;
    }
}
