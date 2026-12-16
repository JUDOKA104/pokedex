<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Security\HashedRememberMeTokens;
use DateTimeImmutable;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Security\Core\Authentication\RememberMe\PersistentToken;

/**
 * Two requests of the same browser change its token at the same time: the browser must keep a token the table
 * knows, or its next request would be taken for a copy and sign every browser of the account out.
 */
final class HashedRememberMeTokensTest extends KernelTestCase
{
    private const string SERIES = 'c2VyaWVzLW9mLWEtcmVtZW1iZXJlZC1icm93c2VyLTE';

    public function testOnlyTheFirstOfTwoRequestsChangesTheToken(): void
    {
        $tokens = self::getContainer()->get(HashedRememberMeTokens::class);
        self::assertInstanceOf(HashedRememberMeTokens::class, $tokens);
        $now = new DateTimeImmutable();
        $tokens->createNewToken(new PersistentToken('sacha@example.com', self::SERIES, 'first.digest', $now->modify('-1 hour')));

        // Both read the row before either changed it.
        $read = $tokens->loadTokenBySeries(self::SERIES);

        $tokens->updateExistingToken($read, 'second.digest', $now);
        $tokens->updateToken(self::SERIES, 'second.digest', $now);
        self::assertFalse($tokens->lostRotation());
        $tokens->reset();

        $tokens->updateExistingToken($read, 'third.digest', $now);
        $tokens->updateToken(self::SERIES, 'third.digest', $now);
        self::assertTrue($tokens->lostRotation(), 'The second request sends no cookie.');

        $stored = $tokens->loadTokenBySeries(self::SERIES);
        self::assertTrue($tokens->verifyToken($stored, 'second.digest'));
        self::assertFalse($tokens->verifyToken($stored, 'third.digest'));
    }
}
