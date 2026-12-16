<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Security\HashedRememberMeTokens;
use Doctrine\DBAL\Connection;
use Symfony\Component\BrowserKit\Cookie;

/**
 * "Remember me": each remembered browser is a row of the database, so that a copied cookie can be stopped.
 */
final class RememberMeApiTest extends ApiTestCase
{
    private const string COOKIE = 'pokedex_remember';

    public function testARememberedBrowserComesBackSignedIn(): void
    {
        $cookie = $this->rememberedCookie();

        $this->openBrowserWith($cookie);
        self::assertSame('sacha@example.com', $this->signedInEmail());
    }

    /**
     * Like a password: a leak of the table gives no cookie that works, nor a series to sign the browsers out with.
     */
    public function testTheTableKeepsFingerprintsNotTheCookie(): void
    {
        $cookie = $this->rememberedCookie();
        [, , , $series, $token] = explode(':', $cookie);
        [$random] = explode('.', $token);

        $row = $this->connection()->fetchAssociative('SELECT series, value FROM rememberme_token');
        self::assertIsArray($row);
        self::assertSame(HashedRememberMeTokens::fingerprint($series), $row['series']);
        self::assertIsString($row['value']);
        self::assertSame(HashedRememberMeTokens::fingerprint($random), explode('.', $row['value'])[0]);
        self::assertStringNotContainsString($random, $row['value']);
    }

    public function testSigningOutStopsACopyOfTheCookie(): void
    {
        $copy = $this->rememberedCookie();
        $this->signOut();

        $this->openBrowserWith($copy);
        self::assertNull($this->signedInEmail());
    }

    /**
     * The copy signed in before its owner signed out: the session it opened ends with the cookie.
     */
    public function testTheSessionOpenedByACopyEndsWhenItsOwnerSignsOut(): void
    {
        $copy = $this->rememberedCookie();
        $owner = $this->client->getCookieJar()->all();

        $this->openBrowserWith($copy);
        self::assertSame('sacha@example.com', $this->signedInEmail());
        $thief = $this->client->getCookieJar()->all();

        $this->switchTo($owner);
        $this->signOut();

        $this->switchTo($thief);
        self::assertNull($this->signedInEmail());
    }

    /**
     * The cookie changes as it is used: when its older value comes back, someone holds a copy.
     */
    public function testAnOldValueOfTheCookieSignsEveryBrowserOut(): void
    {
        $copy = $this->rememberedCookie();

        // The owner comes back later: the value of the cookie changes.
        $this->age();
        $this->openBrowserWith($copy);
        self::assertSame('sacha@example.com', $this->signedInEmail());
        $owner = $this->client->getCookieJar()->all();
        $current = $this->client->getCookieJar()->get(self::COOKIE)?->getValue();
        self::assertIsString($current);
        self::assertNotSame($copy, $current);

        // The copy comes back later still: refused, and every browser of the account is signed out, sessions too.
        $this->age();
        $this->openBrowserWith($copy);
        self::assertNull($this->signedInEmail());
        self::assertSame(0, $this->rememberedBrowsers());
        $this->switchTo($owner);
        self::assertNull($this->signedInEmail());
        $this->openBrowserWith($current);
        self::assertNull($this->signedInEmail());
    }

    /**
     * Within a minute, the former value is still the owner's: two requests sent at the same time.
     */
    public function testTheFormerValueIsAcceptedForAMinute(): void
    {
        $copy = $this->rememberedCookie();
        $this->age();
        $this->openBrowserWith($copy);
        self::assertSame('sacha@example.com', $this->signedInEmail());

        $this->openBrowserWith($copy);
        self::assertSame('sacha@example.com', $this->signedInEmail());
        self::assertSame(1, $this->rememberedBrowsers());
    }

    public function testANewPasswordSignsTheRememberedBrowsersOut(): void
    {
        $copy = $this->rememberedCookie();
        $this->request('PUT', '/api/account/password', ['currentPassword' => self::PASSWORD, 'newPassword' => 'Another horse battery staple 43']);
        self::assertResponseStatusCodeSame(204);
        self::assertSame(0, $this->rememberedBrowsers());
        // The browser that changed it stays signed in.
        self::assertSame('sacha@example.com', $this->signedInEmail());

        $this->openBrowserWith($copy);
        self::assertNull($this->signedInEmail());
    }

    /**
     * Signed in by the cookie, the owner changes the password: the browser stays signed in, by the password now.
     */
    public function testANewPasswordKeepsTheSessionThatChangedIt(): void
    {
        $copy = $this->rememberedCookie();
        $this->openBrowserWith($copy);
        self::assertSame('sacha@example.com', $this->signedInEmail());

        $this->request('PUT', '/api/account/password', ['currentPassword' => self::PASSWORD, 'newPassword' => 'Another horse battery staple 43']);
        self::assertResponseStatusCodeSame(204);
        self::assertSame('sacha@example.com', $this->signedInEmail());
    }

    public function testDeletingTheAccountForgetsItsBrowsers(): void
    {
        $this->rememberedCookie();
        $this->request('DELETE', '/api/account', ['password' => self::PASSWORD]);
        self::assertResponseStatusCodeSame(204);

        self::assertSame(0, $this->rememberedBrowsers());
    }

    /**
     * Creates the account, signs it in with "remember me", and returns the value of the cookie.
     */
    private function rememberedCookie(): string
    {
        $this->register();
        $this->signOut();
        $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD, 'remember' => true]);
        self::assertResponseIsSuccessful();
        $cookie = $this->client->getCookieJar()->get(self::COOKIE)?->getValue();
        self::assertIsString($cookie);

        return $cookie;
    }

    /**
     * Another browser, or the same one the next day: no session, only this "remember me" cookie.
     */
    private function openBrowserWith(string $cookie): void
    {
        $this->switchTo([new Cookie(self::COOKIE, $cookie)]);
    }

    /**
     * @param array<Cookie> $cookies the cookies of a browser, as the jar gave them
     */
    private function switchTo(array $cookies): void
    {
        $this->client->getCookieJar()->clear();
        foreach ($cookies as $cookie) {
            $this->client->getCookieJar()->set($cookie);
        }
    }

    /**
     * An hour goes by: Symfony changes the value of a cookie used a minute after it was written, and accepts its
     * former value for a minute only (cache.remember_me, in PostgreSQL).
     */
    private function age(): void
    {
        $this->connection()->executeStatement("UPDATE rememberme_token SET lastused = lastused - INTERVAL '1 hour'");
        $this->connection()->executeStatement('UPDATE cache_items SET item_time = item_time - 3600');
    }

    private function rememberedBrowsers(): int
    {
        $count = $this->connection()->fetchOne('SELECT count(*) FROM rememberme_token');
        self::assertIsInt($count);

        return $count;
    }

    private function connection(): Connection
    {
        $connection = self::getContainer()->get(Connection::class);
        self::assertInstanceOf(Connection::class, $connection);

        return $connection;
    }
}
