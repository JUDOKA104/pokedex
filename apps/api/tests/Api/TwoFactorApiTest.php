<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Security\TwoFactor\Totp;

/**
 * Two-factor sign-in: set up with the password, turned on with a first code, then asked at each sign-in.
 */
final class TwoFactorApiTest extends ApiTestCase
{
    private string $secret = '';

    public function testTurningItOnAsksForTheCodeAtSignIn(): void
    {
        $this->register();
        $backupCodes = $this->enable();

        self::assertCount(10, $backupCodes);
        $account = $this->request('GET', '/api/account');
        self::assertSame([true, 10], [self::at($account, 'twoFactor'), self::at($account, 'backupCodes')]);
        $this->signOut();

        self::assertProblem(401, 'two_factor_required', $this->login());
        self::assertProblem(401, 'invalid_two_factor_code', $this->login('000000'));
        $this->login($this->code(1));
        self::assertResponseIsSuccessful();
        self::assertSame('sacha@example.com', $this->signedInEmail());
    }

    public function testAWrongPasswordSaysNothingOfTheSecondFactor(): void
    {
        $this->register();
        $this->enable();
        $this->signOut();

        self::assertProblem(401, 'invalid_credentials', $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => 'wrong password', 'code' => $this->code(1)]));
    }

    public function testACodeWorksOnce(): void
    {
        $this->register();
        $this->enable();
        $this->signOut();
        $code = $this->code(1);

        $this->login($code);
        self::assertResponseIsSuccessful();
        $this->signOut();

        self::assertProblem(401, 'invalid_two_factor_code', $this->login($code));
    }

    public function testABackupCodeReplacesTheAppOnce(): void
    {
        $this->register();
        $backupCode = $this->enable()[3];
        self::assertIsString($backupCode);
        $this->signOut();

        $account = $this->login(strtoupper($backupCode));
        self::assertResponseIsSuccessful();
        self::assertSame(9, self::at($account, 'backupCodes'));
        $this->signOut();

        self::assertProblem(401, 'invalid_two_factor_code', $this->login($backupCode));
    }

    public function testWrongCodesCountAsFailedAttempts(): void
    {
        $this->register();
        $this->enable();
        $this->signOut();
        for ($attempt = 1; $attempt <= 5; ++$attempt) {
            $this->login('000000');
        }

        self::assertProblem(429, 'too_many_attempts', $this->login($this->code(1)));
    }

    public function testWrongCodesAreLimitedByAccountWhateverTheAddress(): void
    {
        $this->register();
        $this->enable();
        $this->signOut();
        // Ten addresses, ten wrong codes: each address stays under the limit of the firewall.
        for ($attempt = 1; $attempt <= 10; ++$attempt) {
            $this->client->setServerParameter('REMOTE_ADDR', '203.0.113.'.$attempt);
            self::assertProblem(401, 'invalid_two_factor_code', $this->login('000000'));
        }

        $this->client->setServerParameter('REMOTE_ADDR', '203.0.113.11');
        self::assertProblem(429, 'too_many_attempts', $this->login($this->code(1)));
    }

    public function testACodeMayComeAsANumber(): void
    {
        $this->register();
        $this->enable();
        $this->signOut();

        $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD, 'code' => (int) $this->code(1)]);
        self::assertResponseIsSuccessful();
    }

    public function testBackupCodesStillSignInOnceAppSecretChanged(): void
    {
        $this->register();
        $backupCode = $this->enable()[0];
        self::assertIsString($backupCode);
        $this->signOut();
        // What a new APP_SECRET does: the secret of the app no longer decrypts.
        $this->connection()->executeStatement("UPDATE app_user SET two_factor_secret = 'c2VjcmV0IG9mIGFub3RoZXIga2V5IGF0IGFsbCwgYW5kIGxvbmcgZW5vdWdo'");

        self::assertProblem(401, 'invalid_two_factor_code', $this->login($this->code(1)));
        $this->login($backupCode);
        self::assertResponseIsSuccessful();
    }

    public function testTurningItOnSignsOutTheOtherBrowsers(): void
    {
        $this->register();
        $first = $this->switchTo([]);
        $this->signIn();
        $other = $this->switchTo($first);

        $this->enable();

        self::assertSame('sacha@example.com', $this->signedInEmail(), 'this browser stays signed in');
        $this->switchTo($other);
        self::assertNull($this->signedInEmail());
    }

    public function testSettingUpTakesThePasswordAndAFirstCode(): void
    {
        $this->register();

        self::assertProblem(403, 'wrong_password', $this->request('POST', '/api/account/two-factor', ['password' => 'wrong password']));
        self::assertProblem(409, 'two_factor_not_set_up', $this->request('PUT', '/api/account/two-factor', ['code' => '123456']));

        $setUp = $this->request('POST', '/api/account/two-factor', ['password' => self::PASSWORD]);
        self::assertStringContainsString('no-store', (string) $this->client->getResponse()->headers->get('Cache-Control'));
        self::assertIsString($setUp['uri'] ?? null);
        self::assertStringStartsWith('otpauth://totp/', $setUp['uri']);
        self::assertProblem(422, 'invalid_two_factor_code', $this->request('PUT', '/api/account/two-factor', ['code' => '000000']));
        self::assertFalse(self::at($this->request('GET', '/api/account'), 'twoFactor'));
    }

    public function testNewBackupCodesReplaceTheFormerOnes(): void
    {
        $this->register();
        $former = $this->enable()[0];

        self::assertProblem(422, 'invalid_two_factor_code', $this->request('POST', '/api/account/two-factor/backup-codes', ['password' => self::PASSWORD, 'code' => '000000']));
        self::assertProblem(422, 'invalid_input', $this->request('POST', '/api/account/two-factor/backup-codes', ['password' => self::PASSWORD]));
        $new = self::at($this->request('POST', '/api/account/two-factor/backup-codes', ['password' => self::PASSWORD, 'code' => $this->code(1)]), 'backupCodes');
        self::assertIsList($new);
        self::assertNotContains($former, $new);
        $this->signOut();

        self::assertProblem(401, 'invalid_two_factor_code', $this->login(\is_string($former) ? $former : ''));
    }

    public function testTurningItOffTakesThePasswordAndACode(): void
    {
        $this->register();
        $codes = $this->enable();
        $first = $this->switchTo([]);
        $this->login($this->code(1));
        self::assertResponseIsSuccessful();
        $other = $this->switchTo($first);

        self::assertProblem(403, 'wrong_password', $this->request('DELETE', '/api/account/two-factor', ['password' => 'wrong password', 'code' => $this->code(2)]));
        self::assertProblem(422, 'invalid_two_factor_code', $this->request('DELETE', '/api/account/two-factor', ['password' => self::PASSWORD, 'code' => '000000']));
        // A backup code does as well as the app: the phone may be the thing lost.
        self::assertFalse(self::at($this->request('DELETE', '/api/account/two-factor', ['password' => self::PASSWORD, 'code' => \is_string($codes[0]) ? $codes[0] : '']), 'twoFactor'));

        self::assertSame('sacha@example.com', $this->signedInEmail(), 'this browser stays signed in');
        $this->switchTo($other);
        self::assertNull($this->signedInEmail(), 'the other browsers are signed out');
        $this->signIn();
    }

    public function testTheSessionKeepsNoSecret(): void
    {
        $this->register();
        $this->enable();

        $sessions = $this->connection()->fetchFirstColumn('SELECT sess_data FROM user_session');
        foreach ($sessions as $session) {
            self::assertIsString($session);
            self::assertStringNotContainsString('twoFactorSecret', $session);
            self::assertStringNotContainsString('backupCodes', $session);
        }
    }

    /**
     * @return list<mixed> the backup codes
     */
    private function enable(): array
    {
        $setUp = $this->request('POST', '/api/account/two-factor', ['password' => self::PASSWORD]);
        self::assertResponseIsSuccessful();
        $secret = self::at($setUp, 'secret');
        self::assertIsString($secret);
        $this->secret = self::decodeBase32($secret);

        $enabled = $this->request('PUT', '/api/account/two-factor', ['code' => $this->code(0)]);
        self::assertResponseIsSuccessful();
        $codes = self::at($enabled, 'backupCodes');
        self::assertIsList($codes);

        return $codes;
    }

    /**
     * @return array<mixed> the answer
     */
    private function login(?string $code = null): array
    {
        return $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD, ...(null === $code ? [] : ['code' => $code])]);
    }

    /**
     * The code the app shows now, or in the next period: each code works once.
     */
    private function code(int $periodsLater): string
    {
        return Totp::code($this->secret, intdiv(time(), Totp::PERIOD) + $periodsLater);
    }

    private static function decodeBase32(string $encoded): string
    {
        $bits = '';
        foreach (str_split($encoded) as $character) {
            $bits .= str_pad(decbin((int) strpos('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', $character)), 5, '0', \STR_PAD_LEFT);
        }

        return pack('C*', ...array_map(static fn (string $byte): int => (int) bindec($byte), str_split(substr($bits, 0, intdiv(\strlen($bits), 8) * 8), 8)));
    }
}
