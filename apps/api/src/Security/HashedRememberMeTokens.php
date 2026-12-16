<?php

declare(strict_types=1);

namespace App\Security;

use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Types\Types;
use Psr\Cache\CacheItemPoolInterface;
use SensitiveParameter;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Security\Core\Authentication\RememberMe\CacheTokenVerifier;
use Symfony\Component\Security\Core\Authentication\RememberMe\PersistentToken;
use Symfony\Component\Security\Core\Authentication\RememberMe\PersistentTokenInterface;
use Symfony\Component\Security\Core\Authentication\RememberMe\TokenProviderInterface;
use Symfony\Component\Security\Core\Authentication\RememberMe\TokenVerifierInterface;
use Symfony\Component\Security\Core\Exception\TokenNotFoundException;
use Symfony\Contracts\Service\ResetInterface;

/**
 * The remembered browsers (security.yaml), one row of rememberme_token each, the table of Symfony's
 * DoctrineTokenProvider. Like a password, a leak of the table gives nothing to use: it keeps a fingerprint of the
 * series and of the token of each cookie, never the cookie.
 *
 * A token is "random.digest": the digest binds it to the password and the email of the account
 * (signature_properties), and Symfony reads it back from the row, so it stays as it is.
 *
 * The token changes as it is used. Two requests that change it at the same time would leave the browser with a
 * token the table does not know, taken for a copy: only the first changes the row, the other sends no new cookie.
 */
final class HashedRememberMeTokens implements TokenProviderInterface, TokenVerifierInterface, ResetInterface
{
    /** Accepts the former token of a browser for a minute (requests sent at the same time), as Symfony does. */
    private readonly CacheTokenVerifier $verifier;

    /** @var array<string, string> the token each series had in the table, before this request changed it */
    private array $replaced = [];

    private bool $lostRotation = false;

    public function __construct(
        private readonly Connection $connection,
        // In PostgreSQL, where a minute is a minute: the cache of Symfony for it never expires (cache.system).
        #[Autowire(service: 'cache.remember_me')]
        CacheItemPoolInterface $cache,
    ) {
        $this->verifier = new CacheTokenVerifier($cache, 60, 'stale-');
    }

    /**
     * The fingerprint of a secret part of a cookie: 43 characters, base64url of its SHA-256.
     */
    public static function fingerprint(#[SensitiveParameter] string $secret): string
    {
        return rtrim(strtr(base64_encode(hash('sha256', $secret, true)), '+/', '-_'), '=');
    }

    public function loadTokenBySeries(string $series): PersistentTokenInterface
    {
        $row = $this->connection->fetchAssociative('SELECT value, lastused, username FROM rememberme_token WHERE series = ?', [self::fingerprint($series)]);
        if (false === $row || !\is_string($row['value']) || !\is_string($row['lastused']) || !\is_string($row['username'])) {
            throw new TokenNotFoundException('No remembered browser has this series.');
        }

        return new PersistentToken($row['username'], $series, $row['value'], new DateTimeImmutable($row['lastused']));
    }

    public function deleteTokenBySeries(string $series): void
    {
        $this->connection->executeStatement('DELETE FROM rememberme_token WHERE series = ?', [self::fingerprint($series)]);
    }

    public function createNewToken(PersistentTokenInterface $token): void
    {
        $this->connection->insert('rememberme_token', [
            'series' => self::fingerprint($token->getSeries()),
            'value' => self::tokenFingerprint($token->getTokenValue()),
            'lastused' => DateTimeImmutable::createFromInterface($token->getLastUsed()),
            'class' => '',
            'username' => $token->getUserIdentifier(),
        ], ['lastused' => Types::DATETIME_IMMUTABLE]);
    }

    public function updateToken(string $series, #[SensitiveParameter] string $tokenValue, DateTimeInterface $lastUsed): void
    {
        $values = [self::tokenFingerprint($tokenValue), DateTimeImmutable::createFromInterface($lastUsed), self::fingerprint($series)];
        $types = [Types::STRING, Types::DATETIME_IMMUTABLE, Types::STRING];
        $replaced = $this->replaced[$series] ?? null;
        $sql = 'UPDATE rememberme_token SET value = ?, lastused = ? WHERE series = ?';
        if (null !== $replaced) {
            // Only if no other request changed it in the meantime.
            $sql .= ' AND value = ?';
            $values[] = $replaced;
            $types[] = Types::STRING;
        }

        if (0 === $this->connection->executeStatement($sql, $values, $types)) {
            $this->lostRotation = true;
        }
    }

    public function verifyToken(PersistentTokenInterface $token, #[SensitiveParameter] string $tokenValue): bool
    {
        return $this->verifier->verifyToken(self::stored($token), self::tokenFingerprint($tokenValue));
    }

    public function updateExistingToken(PersistentTokenInterface $token, #[SensitiveParameter] string $tokenValue, DateTimeInterface $lastUsed): void
    {
        $this->replaced[$token->getSeries()] = $token->getTokenValue();
        $this->verifier->updateExistingToken(self::stored($token), self::tokenFingerprint($tokenValue), $lastUsed);
    }

    /**
     * True when another request changed the token of the browser first: the cookie of this one must not be sent.
     */
    public function lostRotation(): bool
    {
        return $this->lostRotation;
    }

    public function reset(): void
    {
        $this->replaced = [];
        $this->lostRotation = false;
    }

    /**
     * "random.digest" becomes "fingerprint(random).digest", 76 characters: within the 88 of the column.
     */
    private static function tokenFingerprint(#[SensitiveParameter] string $tokenValue): string
    {
        $parts = explode('.', $tokenValue, 2);
        $parts[0] = self::fingerprint($parts[0]);

        return implode('.', $parts);
    }

    /**
     * The token as the cache knows it: under the fingerprint of its series, never the series itself.
     */
    private static function stored(PersistentTokenInterface $token): PersistentToken
    {
        return new PersistentToken($token->getUserIdentifier(), self::fingerprint($token->getSeries()), $token->getTokenValue(), $token->getLastUsed());
    }
}
