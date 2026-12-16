<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\User;
use App\Repository\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\BrowserKit\Cookie;

/**
 * The administration: only for ROLE_ADMIN, given from the console; each action written in the journal.
 */
final class AdminApiTest extends ApiTestCase
{
    /**
     * To anyone else, the administration answers as an address that does not exist: nothing tells it is right.
     */
    public function testOnlyAnAdministratorKnowsItExists(): void
    {
        $unknown = $this->request('GET', '/api/nowhere');
        self::assertResponseStatusCodeSame(404);
        $asked = ['GET /api/admin/stats', 'GET /api/admin', 'POST /api/admin/stats', 'DELETE /api/admin/accounts/1', 'GET /api/%61dmin/journal'];

        foreach ($asked as $request) {
            [$method, $uri] = explode(' ', $request);
            self::assertSame($unknown, $this->request($method, $uri, 'GET' === $method ? null : []), 'anonymous: '.$request);
            self::assertResponseStatusCodeSame(404);
        }
        $this->register();
        self::assertFalse(self::at($this->request('GET', '/api/account'), 'admin'));
        foreach ($asked as $request) {
            [$method, $uri] = explode(' ', $request);
            self::assertSame($unknown, $this->request($method, $uri, 'GET' === $method ? null : []), 'signed in: '.$request);
            self::assertResponseStatusCodeSame(404);
        }
    }

    public function testARememberedBrowserSignsInAgainFirst(): void
    {
        $this->register('admin@example.com');
        $this->grantAdmin('admin@example.com');
        $this->signOut();
        $this->request('POST', '/api/auth/login', ['email' => 'admin@example.com', 'password' => self::PASSWORD, 'remember' => true]);
        $remembered = array_filter($this->client->getCookieJar()->all(), static fn (Cookie $cookie): bool => 'pokedex_remember' === $cookie->getName());
        self::assertCount(1, $remembered);
        // The next day: the session is gone, the cookie signs in again by itself.
        $this->switchTo($remembered);

        self::assertSame('admin@example.com', $this->signedInEmail());
        $this->request('GET', '/api/admin/stats');
        self::assertResponseStatusCodeSame(404);
        $this->signIn('admin@example.com');
        $this->request('GET', '/api/admin/stats');
        self::assertResponseIsSuccessful();
    }

    public function testCountsTheAccountsAndTeams(): void
    {
        $this->register('ash@example.com');
        $this->shareTeam('Kanto');
        $this->signOut();
        $this->signInAsAdmin();

        $stats = $this->request('GET', '/api/admin/stats');

        self::assertResponseIsSuccessful();
        self::assertSame([2, 2, 1, 1, 1], [self::at($stats, 'accounts'), self::at($stats, 'newThisWeek'), self::at($stats, 'admins'), self::at($stats, 'teams'), self::at($stats, 'sharedTeams')]);
        self::assertTrue(self::at($this->request('GET', '/api/account'), 'admin'));
    }

    public function testSearchesTheAccountsByEmail(): void
    {
        $this->register('ash@example.com');
        $this->signOut();
        $this->register('misty_water@example.com');
        $this->signOut();
        $this->signInAsAdmin();

        $found = $this->request('GET', '/api/admin/accounts?search=MISTY');
        self::assertSame(['misty_water@example.com'], self::pluck(self::at($found, 'items'), 'email'));
        self::assertSame([1, 1, 20], [self::at($found, 'total'), self::at($found, 'page'), self::at($found, 'pageSize')]);
        // A search is text: _ and % are themselves, never "any character" ("h_" would find ash@…).
        self::assertSame(['misty_water@example.com'], self::pluck(self::at($this->request('GET', '/api/admin/accounts?search=y_w'), 'items'), 'email'));
        self::assertSame([], self::at($this->request('GET', '/api/admin/accounts?search=h_'), 'items'));
        self::assertSame([], self::at($this->request('GET', '/api/admin/accounts?search=%25'), 'items'));
        $all = self::at($this->request('GET', '/api/admin/accounts'), 'items');
        self::assertIsArray($all);
        self::assertCount(3, $all);
        $this->request('GET', '/api/admin/accounts?page=0');
        self::assertResponseStatusCodeSame(400);
    }

    public function testSigningAnAccountOutEndsItsSessions(): void
    {
        $this->register('ash@example.com');
        $ash = $this->switchTo([]);
        $this->signInAsAdmin();

        $this->request('POST', \sprintf('/api/admin/accounts/%d/sign-out', $this->idOf('ash@example.com')));

        self::assertResponseStatusCodeSame(204);
        $this->switchTo($ash);
        self::assertNull($this->signedInEmail());
    }

    public function testASuspendedAccountCannotSignInAndHidesItsTeams(): void
    {
        $this->register('ash@example.com');
        $link = $this->shareTeam('Kanto');
        $ash = $this->switchTo([]);
        $this->signInAsAdmin();
        $id = $this->idOf('ash@example.com');

        $this->request('PUT', \sprintf('/api/admin/accounts/%d/suspension', $id));

        self::assertResponseStatusCodeSame(204);
        $admin = $this->switchTo($ash);
        self::assertNull($this->signedInEmail(), 'its sessions end');
        self::assertProblem(401, 'invalid_credentials', $this->request('POST', '/api/auth/login', ['email' => 'ash@example.com', 'password' => 'wrong password']));
        self::assertProblem(403, 'account_suspended', $this->request('POST', '/api/auth/login', ['email' => 'ash@example.com', 'password' => self::PASSWORD]));
        $this->request('GET', '/api/shared-teams/'.$link);
        self::assertResponseStatusCodeSame(404);

        $this->switchTo($admin);
        $this->request('DELETE', \sprintf('/api/admin/accounts/%d/suspension', $id));
        $this->switchTo([]);
        $this->signIn('ash@example.com');
        $this->request('GET', '/api/shared-teams/'.$link);
        self::assertResponseIsSuccessful();
    }

    public function testDeletesAnAccountButNeverAnAdministrator(): void
    {
        $this->register('ash@example.com');
        $this->signOut();
        $this->signInAsAdmin();

        self::assertProblem(403, 'protected_account', $this->request('DELETE', \sprintf('/api/admin/accounts/%d', $this->idOf('admin@example.com'))));
        $this->request('DELETE', \sprintf('/api/admin/accounts/%d', $this->idOf('ash@example.com')));

        self::assertResponseStatusCodeSame(204);
        self::assertSame(['admin@example.com'], self::pluck(self::at($this->request('GET', '/api/admin/accounts'), 'items'), 'email'));
        self::assertProblem(404, 'not_found', $this->request('DELETE', '/api/admin/accounts/999999'));
    }

    public function testTakesASharedLinkDown(): void
    {
        $this->register('ash@example.com');
        $link = $this->shareTeam('Kanto');
        $this->signOut();
        $this->signInAsAdmin();
        $shared = $this->request('GET', '/api/admin/shared-teams');
        self::assertSame([['Kanto', 'ash@example.com']], self::pluck(self::at($shared, 'items'), 'name', 'owner'));
        $id = self::at($shared, 'items', 0, 'id');
        self::assertIsString($id);

        $this->request('DELETE', '/api/admin/shared-teams/'.$id);

        self::assertResponseStatusCodeSame(204);
        $this->request('GET', '/api/shared-teams/'.$link);
        self::assertResponseStatusCodeSame(404);
        self::assertSame(0, self::at($this->request('GET', '/api/admin/shared-teams'), 'total'));
    }

    public function testAnAdministratorKeepsTheirSharedTeams(): void
    {
        $this->register('misty@example.com');
        $this->grantAdmin('misty@example.com');
        $this->signIn('misty@example.com');
        $link = $this->shareTeam('Azuria');
        $this->signOut();
        $this->signInAsAdmin();
        $team = self::at($this->request('GET', '/api/admin/shared-teams'), 'items', 0, 'id');
        self::assertIsString($team);

        self::assertProblem(403, 'protected_account', $this->request('DELETE', '/api/admin/shared-teams/'.$team));
        $this->request('GET', '/api/shared-teams/'.$link);
        self::assertResponseIsSuccessful();
    }

    public function testAnAccountNumberTooLargeIsMissing(): void
    {
        $this->signInAsAdmin();

        foreach (['2147483648', '9223372036854775807', '0', '01'] as $id) {
            $this->request('DELETE', '/api/admin/accounts/'.$id);
            self::assertResponseStatusCodeSame(404, $id);
        }
    }

    public function testTheJournalKeepsEachAction(): void
    {
        // Brock names a team after Ash: the journal keeps the owner apart from the name.
        $this->register('brock@example.com');
        $this->shareTeam('Kanto (ash@example.com)');
        $this->signOut();
        $this->register('ash@example.com');
        $this->signOut();
        $this->signInAsAdmin();
        $id = $this->idOf('ash@example.com');

        $this->request('PUT', \sprintf('/api/admin/accounts/%d/suspension', $id));
        $this->request('DELETE', \sprintf('/api/admin/accounts/%d/suspension', $id));
        $this->request('POST', \sprintf('/api/admin/accounts/%d/sign-out', $id));

        $team = self::at($this->request('GET', '/api/admin/shared-teams'), 'items', 0, 'id');
        self::assertIsString($team);
        $this->request('DELETE', '/api/admin/shared-teams/'.$team);

        $journal = self::at($this->request('GET', '/api/admin/journal'), 'items');
        // The name of the team apart from the owner: a name cannot pass for another owner.
        self::assertSame(
            [
                ['unshare', 'brock@example.com', 'Kanto (ash@example.com)'],
                ['sign_out', 'ash@example.com', null],
                ['reactivate', 'ash@example.com', null],
                ['suspend', 'ash@example.com', null],
            ],
            self::pluck($journal, 'kind', 'target', 'detail'),
        );
        self::assertSame(array_fill(0, 4, 'admin@example.com'), self::pluck($journal, 'admin'));
    }

    /**
     * Creates the account admin@example.com, makes it an administrator as the console does, and signs it in.
     */
    private function signInAsAdmin(): void
    {
        $this->register('admin@example.com');
        $this->grantAdmin('admin@example.com');
        $this->signIn('admin@example.com');
    }

    private function grantAdmin(string $email): void
    {
        $user = self::getContainer()->get(UserRepository::class)->findOneBy(['email' => $email]);
        self::assertInstanceOf(User::class, $user);
        $user->grantAdmin();
        self::getContainer()->get(EntityManagerInterface::class)->flush();
    }

    /**
     * @return string the token of the link
     */
    private function shareTeam(string $name): string
    {
        $this->importPokedex();
        $team = $this->request('POST', '/api/teams', ['name' => $name, 'members' => [1]]);
        self::assertResponseStatusCodeSame(201);
        $id = self::at($team, 'id');
        self::assertIsString($id);
        $token = self::at($this->request('PUT', \sprintf('/api/teams/%s/share', $id)), 'shareToken');
        self::assertIsString($token);

        return $token;
    }

    private function idOf(string $email): int
    {
        $id = $this->connection()->fetchOne('SELECT id FROM app_user WHERE email = ?', [$email]);
        self::assertIsInt($id);

        return $id;
    }
}
