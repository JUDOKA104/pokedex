<?php

declare(strict_types=1);

namespace App\Entity;

use App\Enum\Locale;
use App\Repository\UserRepository;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use LogicException;
use Symfony\Component\Security\Core\User\EquatableInterface;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;

/**
 * An account: signs in with its email and password, and a code of an authenticator app when it turned on
 * two-factor sign-in. It owns teams.
 */
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface, EquatableInterface
{
    public const string ADMIN = 'ROLE_ADMIN';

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

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    public private(set) ?DateTimeImmutable $lastSignedInAt = null;

    /** Kept in each session and "remember me" cookie: raising it ends them all, wherever they are. */
    #[ORM\Column(options: ['default' => 0])]
    public private(set) int $sessionVersion = 0;

    /** Set by an administrator: the account can no longer sign in, and its shared teams are hidden. */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    public private(set) ?DateTimeImmutable $suspendedAt = null;

    /** The secret of the authenticator app, encrypted (TwoFactorSecrets); set before two-factor is on. */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    public private(set) ?string $twoFactorSecret = null;

    /** Null while two-factor sign-in is off, or set up but not confirmed with a first code. */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    public private(set) ?DateTimeImmutable $twoFactorEnabledAt = null;

    /** The period (30 seconds) of the last code accepted: a code works once. */
    #[ORM\Column(nullable: true)]
    private ?int $twoFactorLastStep = null;

    /** @var list<string> SHA-256 of the backup codes not used yet: each one replaces a code once */
    #[ORM\Column(type: Types::JSON, options: ['jsonb' => true, 'default' => '[]'])]
    private array $backupCodes = [];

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

    public function signedIn(): void
    {
        $this->lastSignedInAt = new DateTimeImmutable();
    }

    /**
     * Ends every session and "remember me" cookie of the account: none matches it any more (isEqualTo,
     * signature_properties in security.yaml).
     */
    public function signOutEverywhere(): void
    {
        ++$this->sessionVersion;
    }

    public function suspend(): void
    {
        $this->suspendedAt ??= new DateTimeImmutable();
        $this->signOutEverywhere();
    }

    public function reactivate(): void
    {
        $this->suspendedAt = null;
    }

    public function isAdmin(): bool
    {
        return \in_array(self::ADMIN, $this->roles, true);
    }

    public function grantAdmin(): void
    {
        $this->roles = array_values(array_unique([...$this->roles, self::ADMIN]));
    }

    public function revokeAdmin(): void
    {
        $this->roles = array_values(array_diff($this->roles, [self::ADMIN]));
    }

    public function hasTwoFactor(): bool
    {
        return null !== $this->twoFactorEnabledAt;
    }

    /**
     * @param string $encryptedSecret a new secret, waiting for a first code of the app
     */
    public function setUpTwoFactor(string $encryptedSecret): void
    {
        $this->twoFactorSecret = $encryptedSecret;
        $this->twoFactorEnabledAt = null;
        $this->twoFactorLastStep = null;
        $this->backupCodes = [];
    }

    /**
     * @param int          $step        the period of the code that confirmed the secret
     * @param list<string> $backupCodes SHA-256 of the backup codes
     */
    public function enableTwoFactor(int $step, array $backupCodes): void
    {
        $this->twoFactorEnabledAt = new DateTimeImmutable();
        $this->twoFactorLastStep = $step;
        $this->backupCodes = $backupCodes;
    }

    public function disableTwoFactor(): void
    {
        $this->twoFactorSecret = null;
        $this->twoFactorEnabledAt = null;
        $this->twoFactorLastStep = null;
        $this->backupCodes = [];
    }

    /**
     * The period of the last code accepted: an older code, or the same, is refused. Codes are spent by
     * TwoFactorManager::verify, in one UPDATE each.
     */
    public function lastTwoFactorStep(): ?int
    {
        return $this->twoFactorLastStep;
    }

    /**
     * @param list<string> $backupCodes SHA-256 of new backup codes, which replace the others
     */
    public function replaceBackupCodes(array $backupCodes): void
    {
        $this->backupCodes = $backupCodes;
    }

    public function backupCodesLeft(): int
    {
        return \count($this->backupCodes);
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
        // What signs in with a second factor stays out of the sessions.
        unset($data['twoFactorSecret'], $data["\0".self::class."\0backupCodes"]);

        return $data;
    }

    /**
     * Whether a session still belongs to the account (Symfony asks on each request, $this coming from the
     * session): same email, password and roles, not signed out everywhere since, and not suspended.
     */
    public function isEqualTo(UserInterface $user): bool
    {
        return $user instanceof self
            && $this->email === $user->email
            && \in_array($this->password, [$user->password, hash('crc32c', $user->password)], true)
            && $this->getRoles() === $user->getRoles()
            && $this->sessionVersion === $user->sessionVersion
            && null === $user->suspendedAt;
    }
}
