<?php

declare(strict_types=1);

namespace App\Tests\Api;

final class AuthApiTest extends ApiTestCase
{
    public function testCreatingAnAccountSignsItIn(): void
    {
        self::assertNull($this->signedInEmail());

        $account = $this->request('POST', '/api/auth/register', ['email' => ' Sacha@Example.com ', 'password' => self::PASSWORD, 'locale' => 'en']);

        self::assertResponseStatusCodeSame(201);
        self::assertSame(['sacha@example.com', 'en'], [self::at($account, 'email'), self::at($account, 'locale')]);
        self::assertSame('sacha@example.com', $this->signedInEmail());
    }

    public function testAnAccountNeedsAValidEmailAndAStrongPassword(): void
    {
        $violations = self::violations($this->request('POST', '/api/auth/register', ['email' => 'not an email', 'password' => 'pikachu']));

        self::assertSame(['invalid_format'], $violations['email']);
        self::assertContains('too_short', $violations['password']);
        self::assertContains('password_strength', $violations['password']);

        $violations = self::violations($this->request('POST', '/api/auth/register', ['email' => 'sacha@example.com', 'password' => self::PASSWORD, 'locale' => 'de']));
        self::assertArrayHasKey('locale', $violations);
    }

    public function testAnEmailHasOneAccount(): void
    {
        $this->register();
        $this->signOut();

        self::assertProblem(409, 'email_taken', $this->request('POST', '/api/auth/register', ['email' => 'SACHA@example.com', 'password' => self::PASSWORD]));
    }

    public function testSignsInAndOut(): void
    {
        $this->register();
        $this->signOut();
        self::assertNull($this->signedInEmail());

        $account = $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD]);

        self::assertResponseIsSuccessful();
        self::assertSame('sacha@example.com', self::at($account, 'email'));
        self::assertSame('sacha@example.com', $this->signedInEmail());
    }

    public function testAWrongPasswordSaysNothingAboutTheAccount(): void
    {
        $this->register();
        $this->signOut();

        $wrongPassword = $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => 'wrong password']);
        self::assertProblem(401, 'invalid_credentials', $wrongPassword);
        $noAccount = $this->request('POST', '/api/auth/login', ['email' => 'nobody@example.com', 'password' => 'wrong password']);
        self::assertProblem(401, 'invalid_credentials', $noAccount);
        self::assertSame($wrongPassword, $noAccount);
    }

    public function testSignInAttemptsAreLimited(): void
    {
        $this->register();
        $this->signOut();
        for ($attempt = 1; $attempt <= 5; ++$attempt) {
            $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => 'wrong password']);
        }

        // Even with the right password, until the window ends.
        self::assertProblem(429, 'too_many_attempts', $this->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD]));
    }

    public function testAccountCreationsAreLimitedByAddress(): void
    {
        for ($account = 1; $account <= 5; ++$account) {
            $this->register(\sprintf('trainer%d@example.com', $account));
            $this->signOut();
        }

        self::assertProblem(429, 'too_many_requests', $this->request('POST', '/api/auth/register', ['email' => 'trainer6@example.com', 'password' => self::PASSWORD]));
        self::assertResponseHasHeader('Retry-After');
    }

    public function testAnotherSiteCannotWriteToTheApi(): void
    {
        $this->register();

        $problem = $this->request('POST', '/api/auth/logout', headers: ['Sec-Fetch-Site' => 'cross-site']);
        self::assertProblem(403, 'cross_site_request', $problem);
        $problem = $this->request('POST', '/api/auth/logout', headers: ['Origin' => 'https://evil.example']);
        self::assertProblem(403, 'cross_site_request', $problem);

        // A form of another site can only send form data, never JSON.
        $this->client->request('POST', '/api/auth/login', ['email' => 'sacha@example.com', 'password' => self::PASSWORD]);
        self::assertProblem(415, 'unsupported_media_type', self::decode((string) $this->client->getResponse()->getContent()));

        self::assertSame('sacha@example.com', $this->signedInEmail());
    }
}
