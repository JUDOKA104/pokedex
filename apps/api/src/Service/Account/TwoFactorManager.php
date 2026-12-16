<?php

declare(strict_types=1);

namespace App\Service\Account;

use App\Entity\User;
use App\Http\ApiException;
use App\Security\RememberedBrowsers;
use App\Security\TwoFactor\BackupCodes;
use App\Security\TwoFactor\Base32;
use App\Security\TwoFactor\Totp;
use App\Security\TwoFactor\TwoFactorSecrets;
use Doctrine\ORM\EntityManagerInterface;
use LogicException;
use Psr\Log\LoggerInterface;
use SensitiveParameter;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use UnexpectedValueException;

/**
 * Two-factor sign-in: set up with the password, turned on by a first code of the app, which proves the
 * secret was saved. The backup codes are shown once, then only their fingerprints remain.
 */
final readonly class TwoFactorManager
{
    private const string ISSUER = 'Pokédex';

    public function __construct(
        private EntityManagerInterface $entityManager,
        private AccountManager $accounts,
        private TwoFactorSecrets $secrets,
        private RememberedBrowsers $rememberedBrowsers,
        #[Target('account')]
        private RateLimiterFactoryInterface $accountLimiter,
        private LoggerInterface $logger,
    ) {
    }

    /**
     * @return array{secret: string, uri: string} the secret, to type into the app, and the address of its QR code
     */
    public function setUp(User $user, #[SensitiveParameter] string $password): array
    {
        $this->accounts->confirmPassword($user, $password);
        if ($user->hasTwoFactor()) {
            throw self::alreadyEnabled();
        }
        $secret = random_bytes(20);
        $user->setUpTwoFactor($this->secrets->encrypt($secret));
        $this->entityManager->flush();

        return ['secret' => Base32::encode($secret), 'uri' => Totp::uri($secret, $user->email, self::ISSUER)];
    }

    /**
     * Turns two-factor sign-in on, and signs out every other browser: from now on, they need a code.
     *
     * @return list<string> the backup codes, shown once
     */
    public function enable(User $user, string $code): array
    {
        $this->consume($user);
        if ($user->hasTwoFactor()) {
            throw self::alreadyEnabled();
        }
        $secret = $this->secret($user) ?? throw new ApiException(409, 'two_factor_not_set_up', 'Set up two-factor sign-in first.');
        $step = Totp::verify($secret, trim($code), time(), null) ?? throw self::wrongCode();
        $codes = BackupCodes::generate();
        $user->enableTwoFactor($step, BackupCodes::hashAll(self::id($user), $codes));
        $user->signOutEverywhere();
        $this->entityManager->flush();
        $this->rememberedBrowsers->forget($user->email);

        return $codes;
    }

    /**
     * @return list<string> new backup codes: the former ones stop working
     */
    public function replaceBackupCodes(User $user, #[SensitiveParameter] string $password, #[SensitiveParameter] string $code): array
    {
        $this->confirm($user, $password, $code);
        $codes = BackupCodes::generate();
        $user->replaceBackupCodes(BackupCodes::hashAll(self::id($user), $codes));
        $this->entityManager->flush();

        return $codes;
    }

    /**
     * Turns it off, and signs out every other browser: one signed in with the second factor may no longer be
     * the visitor's.
     */
    public function disable(User $user, #[SensitiveParameter] string $password, #[SensitiveParameter] string $code): void
    {
        $this->confirm($user, $password, $code);
        $user->disableTwoFactor();
        $user->signOutEverywhere();
        $this->entityManager->flush();
        $this->rememberedBrowsers->forget($user->email);
    }

    /**
     * The password, then a code: the password is counted by account (AccountManager), a wrong code too.
     */
    private function confirm(User $user, #[SensitiveParameter] string $password, #[SensitiveParameter] string $code): void
    {
        $this->accounts->confirmPassword($user, $password);
        $this->assertEnabled($user);
        if (!$this->verify($user, $code)) {
            throw self::wrongCode();
        }
    }

    /**
     * At sign-in: a code of the app, never one already used, or a backup code, which is then spent. Each is
     * spent by one conditional UPDATE: of two sign-ins sent at once with the same code, one only passes.
     */
    public function verify(User $user, #[SensitiveParameter] string $code): bool
    {
        if (!$user->hasTwoFactor()) {
            return false;
        }
        $secret = $this->secret($user);
        $step = null === $secret ? null : Totp::verify($secret, trim($code), time(), $user->lastTwoFactorStep());
        $connection = $this->entityManager->getConnection();
        $spent = null !== $step
            ? $connection->executeStatement(
                'UPDATE app_user SET two_factor_last_step = ? WHERE id = ? AND (two_factor_last_step IS NULL OR two_factor_last_step < ?)',
                [$step, self::id($user), $step],
            )
            : $connection->executeStatement(
                'UPDATE app_user SET backup_codes = backup_codes - CAST(? AS TEXT) WHERE id = ? AND jsonb_exists(backup_codes, ?)',
                [$hash = BackupCodes::hash(self::id($user), $code), self::id($user), $hash],
            );
        if (1 !== $spent) {
            return false;
        }
        $this->entityManager->refresh($user);

        return true;
    }

    /**
     * The secret of the app, or null when APP_SECRET changed since: the backup codes still sign in, and the
     * account sets the app up again.
     */
    private function secret(User $user): ?string
    {
        if (null === $user->twoFactorSecret) {
            return null;
        }
        try {
            return $this->secrets->decrypt($user->twoFactorSecret);
        } catch (UnexpectedValueException) {
            $this->logger->warning('The two-factor secret of account {id} was encrypted with another APP_SECRET.', ['id' => $user->id]);

            return null;
        }
    }

    private static function id(User $user): int
    {
        return $user->id ?? throw new LogicException('The account is not saved yet.');
    }

    private function assertEnabled(User $user): void
    {
        if (!$user->hasTwoFactor()) {
            throw new ApiException(409, 'two_factor_disabled', 'Two-factor sign-in is off.');
        }
    }

    private function consume(User $user): void
    {
        $limit = $this->accountLimiter->create((string) $user->id)->consume();
        if (!$limit->isAccepted()) {
            throw ApiException::tooManyRequests($limit->getRetryAfter());
        }
    }

    private static function alreadyEnabled(): ApiException
    {
        return new ApiException(409, 'two_factor_enabled', 'Two-factor sign-in is already on.');
    }

    private static function wrongCode(): ApiException
    {
        return new ApiException(422, 'invalid_two_factor_code', 'Wrong code: type the one the app shows now.');
    }
}
