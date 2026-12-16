<?php

declare(strict_types=1);

namespace App\Security\TwoFactor;

/**
 * The codes that replace the app, once each, when the phone is lost: ten codes of ten characters (about
 * 50 random bits each), kept as SHA-256 only, salted with the account: a leaked table cannot be searched
 * for every account at once. They need no APP_SECRET, so they still sign in once it changes.
 */
final class BackupCodes
{
    public const int COUNT = 10;

    /** No 0, 1, i, l, o: nothing to mistake when copying a code by hand. */
    private const string ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

    /**
     * @return list<string> new codes, such as "k7m2p-q9xht", to show once
     */
    public static function generate(): array
    {
        $codes = [];
        for ($index = 0; $index < self::COUNT; ++$index) {
            $code = '';
            for ($character = 0; $character < 10; ++$character) {
                $code .= self::ALPHABET[random_int(0, \strlen(self::ALPHABET) - 1)];
            }
            $codes[] = substr($code, 0, 5).'-'.substr($code, 5);
        }

        return $codes;
    }

    /**
     * The fingerprint kept: spaces, dashes and capitals typed do not count.
     */
    public static function hash(int $account, string $code): string
    {
        return hash('sha256', $account.':'.strtolower((string) preg_replace('/[\s-]+/', '', $code)));
    }

    /**
     * @param list<string> $codes
     *
     * @return list<string>
     */
    public static function hashAll(int $account, array $codes): array
    {
        return array_map(static fn (string $code): string => self::hash($account, $code), $codes);
    }
}
