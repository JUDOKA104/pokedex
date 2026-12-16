<?php

declare(strict_types=1);

namespace App\Tests\Entity;

use App\Entity\User;
use App\Enum\Locale;
use PHPUnit\Framework\TestCase;

/**
 * The account as the session keeps it.
 */
final class UserTest extends TestCase
{
    private const string HASH = '$argon2id$v=19$m=65536,t=4,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaGhhc2g';

    public function testTheSessionKeepsAFingerprintOfThePasswordNotItsHash(): void
    {
        $session = serialize(new User('sacha@example.com', self::HASH, Locale::French));
        $restored = unserialize($session);

        self::assertStringNotContainsString('$argon2', $session);
        self::assertInstanceOf(User::class, $restored);
        // Symfony compares it with the fingerprint of the current hash: a changed password ends the session.
        self::assertSame(hash('crc32c', self::HASH), $restored->getPassword());
        self::assertSame('sacha@example.com', $restored->email);
    }
}
