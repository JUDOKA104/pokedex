<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Doctrine\DBAL\Connection;
use Symfony\Component\BrowserKit\Cookie;

final class AccountApiTest extends ApiTestCase
{
    private const string NEW_PASSWORD = 'Another long passphrase 2026';

    public function testTheAccountNeedsASignIn(): void
    {
        self::assertProblem(401, 'unauthenticated', $this->request('GET', '/api/account'));
        self::assertProblem(401, 'unauthenticated', $this->request('GET', '/api/teams'));
    }

    public function testChangesTheLanguage(): void
    {
        $this->register();

        $account = $this->request('PATCH', '/api/account', ['locale' => 'en']);

        self::assertResponseIsSuccessful();
        self::assertSame('en', self::at($account, 'locale'));
        self::assertSame('en', self::at($this->request('GET', '/api/account'), 'locale'));
    }

    public function testChangesTheEmailWithThePassword(): void
    {
        $this->register();

        self::assertProblem(403, 'wrong_password', $this->request('PUT', '/api/account/email', ['email' => 'ash@example.com', 'password' => 'wrong password']));
        $account = $this->request('PUT', '/api/account/email', ['email' => 'Ash@Example.com', 'password' => self::PASSWORD]);

        self::assertResponseIsSuccessful();
        self::assertSame('ash@example.com', self::at($account, 'email'));
        $this->signOut();
        $this->signIn('ash@example.com');
    }

    public function testAnEmailOfAnotherAccountIsTaken(): void
    {
        $this->register('ash@example.com');
        $this->signOut();
        $this->register();

        self::assertProblem(409, 'email_taken', $this->request('PUT', '/api/account/email', ['email' => 'ash@example.com', 'password' => self::PASSWORD]));
    }

    public function testNewEmailsCountWithTheAccountsCreated(): void
    {
        // Two accounts made from this address, then three addresses asked: the five that an hour allows.
        $this->register('ash@example.com');
        $this->signOut();
        $this->register();
        foreach (['ash@example.com', 'misty@example.com', 'brock@example.com'] as $email) {
            $this->request('PUT', '/api/account/email', ['email' => $email, 'password' => self::PASSWORD]);
            self::assertLessThan(429, $this->client->getResponse()->getStatusCode(), $email);
        }

        self::assertProblem(429, 'too_many_requests', $this->request('PUT', '/api/account/email', ['email' => 'gary@example.com', 'password' => self::PASSWORD]));
    }

    public function testChangesThePassword(): void
    {
        $this->register();

        $violations = self::violations($this->request('PUT', '/api/account/password', ['currentPassword' => self::PASSWORD, 'newPassword' => self::PASSWORD]));
        self::assertSame(['is_equal'], $violations['newPassword']);

        $this->request('PUT', '/api/account/password', ['currentPassword' => self::PASSWORD, 'newPassword' => self::NEW_PASSWORD]);
        self::assertResponseStatusCodeSame(204);
        // Still signed in: the session follows the new password.
        self::assertSame('sacha@example.com', $this->signedInEmail());

        $this->signOut();
        self::assertProblem(401, 'invalid_credentials', $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD]));
        $this->signIn(password: self::NEW_PASSWORD);
    }

    public function testWrongPasswordsAreLimited(): void
    {
        $this->register();
        for ($attempt = 1; $attempt <= 10; ++$attempt) {
            $this->request('DELETE', '/api/account', ['password' => 'wrong password']);
        }

        self::assertProblem(429, 'too_many_requests', $this->request('DELETE', '/api/account', ['password' => self::PASSWORD]));
    }

    public function testExportsTheAccountWithItsTeams(): void
    {
        $this->importPokedex();
        $this->register();
        $this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [1, 2]]);

        $export = $this->request('GET', '/api/account/export');

        self::assertResponseIsSuccessful();
        self::assertStringStartsWith('attachment;', (string) $this->client->getResponse()->headers->get('Content-Disposition'));
        self::assertSame('sacha@example.com', self::at($export, 'account', 'email'));
        self::assertSame([['Kanto', [1, 2]]], self::pluck(self::at($export, 'teams'), 'name', 'members'));
    }

    public function testDeletingTheAccountDeletesItsTeamsAndSignsOut(): void
    {
        $this->importPokedex();
        $this->register();
        $this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [1]]);

        $this->request('DELETE', '/api/account', ['password' => self::PASSWORD]);

        self::assertResponseStatusCodeSame(204);
        self::assertNull($this->signedInEmail());
        $connection = $this->client->getContainer()->get(Connection::class);
        self::assertSame([0, 0, 0], array_map(
            static fn (string $table): mixed => $connection->fetchOne(\sprintf('SELECT count(*) FROM %s', $table)),
            ['app_user', 'team', 'team_member'],
        ));
    }

    public function testSigningOutEverywhereEndsEverySessionAndRememberedBrowser(): void
    {
        $this->register();
        $first = $this->switchTo([]);
        $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD, 'remember' => true]);
        $remembered = $this->switchTo($first);
        $cookie = array_find($remembered, static fn (Cookie $cookie): bool => 'pokedex_remember' === $cookie->getName());
        self::assertNotNull($cookie);

        $this->request('POST', '/api/account/sign-out-everywhere');

        self::assertResponseStatusCodeSame(204);
        self::assertNull($this->signedInEmail(), 'this browser too');
        $this->switchTo($remembered);
        self::assertNull($this->signedInEmail(), 'the session of the other browser ends');
        // Its cookie alone no longer signs in.
        $this->switchTo([$cookie]);
        self::assertNull($this->signedInEmail());
        $this->signIn();
    }
}
