<?php

declare(strict_types=1);

namespace App\Security;

use Doctrine\DBAL\Connection;
use SensitiveParameter;

/**
 * The browsers that "remember" an account: the rows of rememberme_token (HashedRememberMeTokens), one per
 * browser, under the email of the account.
 */
final readonly class RememberedBrowsers
{
    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * Signs every remembered browser of the account out: its cookie no longer matches any row, and the sessions
     * the cookies opened end too (RememberedSessionListener).
     */
    public function forget(string $email): void
    {
        $this->connection->executeStatement('DELETE FROM rememberme_token WHERE username = ?', [$email]);
    }

    /**
     * The email of the account a browser is remembered for, or null when no browser has this series.
     */
    public function accountOf(#[SensitiveParameter] string $series): ?string
    {
        $email = $this->connection->fetchOne('SELECT username FROM rememberme_token WHERE series = ?', [HashedRememberMeTokens::fingerprint($series)]);

        return \is_string($email) ? $email : null;
    }

    /**
     * Whether a browser is still remembered, from the fingerprint of its series.
     */
    public function isRemembered(string $seriesFingerprint): bool
    {
        return false !== $this->connection->fetchOne('SELECT 1 FROM rememberme_token WHERE series = ?', [$seriesFingerprint]);
    }
}
