<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Security\TwoFactor\BackupCodes;
use App\Security\TwoFactor\Base32;
use App\Security\TwoFactor\Totp;
use App\Security\TwoFactor\TwoFactorSecrets;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use UnexpectedValueException;

/**
 * The codes of authenticator apps, their secret and the backup codes.
 */
final class TotpTest extends TestCase
{
    /** The secret of the test vectors of RFC 6238 (appendix B), for SHA-1. */
    private const string SECRET = '12345678901234567890';

    /**
     * @return iterable<string, array{int, string}> the last six digits of the eight of the RFC
     */
    public static function rfcVectors(): iterable
    {
        yield '59' => [59, '287082'];
        yield '1111111109' => [1111111109, '081804'];
        yield '1111111111' => [1111111111, '050471'];
        yield '1234567890' => [1234567890, '005924'];
        yield '2000000000' => [2000000000, '279037'];
        yield '20000000000' => [20000000000, '353130'];
    }

    #[DataProvider('rfcVectors')]
    public function testGivesTheCodesOfTheRfc(int $time, string $code): void
    {
        self::assertSame($code, Totp::code(self::SECRET, intdiv($time, Totp::PERIOD)));
    }

    public function testAcceptsTheCodeOfNowOrOfThePeriodBesideOnce(): void
    {
        $time = 1111111109;
        $step = intdiv($time, Totp::PERIOD);

        self::assertSame($step, Totp::verify(self::SECRET, Totp::code(self::SECRET, $step), $time, null));
        self::assertSame($step - 1, Totp::verify(self::SECRET, Totp::code(self::SECRET, $step - 1), $time, null));
        self::assertSame($step + 1, Totp::verify(self::SECRET, Totp::code(self::SECRET, $step + 1), $time, null));
        self::assertNull(Totp::verify(self::SECRET, Totp::code(self::SECRET, $step - 2), $time, null), 'a minute old');
        // Used once: neither that code nor an older one works again.
        self::assertNull(Totp::verify(self::SECRET, Totp::code(self::SECRET, $step), $time, $step));
        self::assertNull(Totp::verify(self::SECRET, Totp::code(self::SECRET, $step - 1), $time, $step));
        self::assertNull(Totp::verify(self::SECRET, ' 081804', $time, null), 'six digits, nothing else');
    }

    public function testEncodesTheSecretInBase32(): void
    {
        // RFC 4648, section 10, without padding.
        self::assertSame(['', 'MY', 'MZXQ', 'MZXW6', 'MZXW6YQ', 'MZXW6YTB', 'MZXW6YTBOI'], array_map(Base32::encode(...), ['', 'f', 'fo', 'foo', 'foob', 'fooba', 'foobar']));
        self::assertStringStartsWith('otpauth://totp/Pok%C3%A9dex:sacha%40example.com?secret=MZXW6YTBOI&issuer=Pok%C3%A9dex', Totp::uri('foobar', 'sacha@example.com', 'Pokédex'));
    }

    public function testKeepsTheSecretEncrypted(): void
    {
        $secrets = new TwoFactorSecrets('an app secret');
        $encrypted = $secrets->encrypt(self::SECRET);

        self::assertStringNotContainsString(self::SECRET, (string) base64_decode($encrypted, true));
        self::assertNotSame($encrypted, $secrets->encrypt(self::SECRET), 'a new nonce each time');
        self::assertSame(self::SECRET, $secrets->decrypt($encrypted));

        $this->expectException(UnexpectedValueException::class);
        new TwoFactorSecrets('another app secret')->decrypt($encrypted);
    }

    public function testBackupCodesAreRandomAndEasyToType(): void
    {
        $codes = BackupCodes::generate();

        self::assertCount(BackupCodes::COUNT, array_unique($codes));
        self::assertMatchesRegularExpression('/^[a-hjkmnp-z2-9]{5}-[a-hjkmnp-z2-9]{5}$/', $codes[0]);
        self::assertSame(BackupCodes::hash(7, 'k7m2p-q9xht'), BackupCodes::hash(7, ' K7M2P Q9XHT '));
        self::assertNotSame(BackupCodes::hash(7, 'k7m2p-q9xht'), BackupCodes::hash(8, 'k7m2p-q9xht'), 'salted with the account');
    }
}
