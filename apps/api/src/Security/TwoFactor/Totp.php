<?php

declare(strict_types=1);

namespace App\Security\TwoFactor;

/**
 * The codes of authenticator apps (TOTP, RFC 6238): HMAC-SHA1 of the 30-second period, six digits.
 */
final class Totp
{
    public const int PERIOD = 30;

    public const int DIGITS = 6;

    /** The period before and after are accepted too: the clock of a phone drifts, and typing takes time. */
    private const int DRIFT = 1;

    /**
     * @param string $secret the raw secret shared with the app
     * @param int    $step   the number of periods since 1970
     */
    public static function code(string $secret, int $step): string
    {
        $hash = hash_hmac('sha1', pack('J', $step), $secret, true);
        $offset = \ord($hash[19]) & 0x0F;
        $value = unpack('N', substr($hash, $offset, 4));
        $number = (\is_array($value) && \is_int($value[1]) ? $value[1] : 0) & 0x7FFFFFFF;

        return str_pad((string) ($number % 10 ** self::DIGITS), self::DIGITS, '0', \STR_PAD_LEFT);
    }

    /**
     * @param int      $time     the current Unix time
     * @param int|null $lastStep the period of the last code accepted: neither it nor an earlier one works again
     *
     * @return int|null the period of the code, or null when it is not a code of now
     */
    public static function verify(string $secret, string $code, int $time, ?int $lastStep): ?int
    {
        if (1 !== preg_match('/^\d{6}$/', $code)) {
            return null;
        }
        $now = intdiv($time, self::PERIOD);
        $matched = null;
        // Every period is computed, whichever matches: the time taken says nothing about the code.
        for ($step = $now - self::DRIFT; $step <= $now + self::DRIFT; ++$step) {
            if (hash_equals(self::code($secret, $step), $code) && (null === $lastStep || $step > $lastStep)) {
                $matched ??= $step;
            }
        }

        return $matched;
    }

    /**
     * The address an authenticator app reads from the QR code.
     */
    public static function uri(string $secret, string $account, string $issuer): string
    {
        return \sprintf(
            'otpauth://totp/%s:%s?%s',
            rawurlencode($issuer),
            rawurlencode($account),
            http_build_query(['secret' => Base32::encode($secret), 'issuer' => $issuer, 'algorithm' => 'SHA1', 'digits' => self::DIGITS, 'period' => self::PERIOD], encoding_type: \PHP_QUERY_RFC3986),
        );
    }
}
