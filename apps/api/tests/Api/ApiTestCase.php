<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\BrowserKit\Cookie;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * Calls the API as the web app does: JSON in and out, cookies kept from one request to the next.
 * Each test runs in a transaction, rolled back at its end.
 */
abstract class ApiTestCase extends WebTestCase
{
    /** Long and varied enough for the password rules. */
    protected const string PASSWORD = 'Correct horse battery staple 42';

    protected KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = self::createClient();
    }

    /**
     * Fills the database with the copy of PokéAPI in tests/Fixtures/PokeApi: the Bulbizarre family.
     */
    protected function importPokedex(): void
    {
        $command = new CommandTester(new Application($this->client->getKernel())->find('pokeapi:import'));
        $command->execute([]);
        $command->assertCommandIsSuccessful();
    }

    /**
     * @param array<mixed>|null     $json
     * @param array<string, string> $headers HTTP headers, such as ['If-None-Match' => '…']
     *
     * @return array<mixed> the decoded answer, empty when it has no body
     */
    protected function request(string $method, string $uri, ?array $json = null, array $headers = []): array
    {
        $server = ['HTTP_ACCEPT' => 'application/json'];
        foreach ($headers as $name => $value) {
            $server['HTTP_'.strtoupper(str_replace('-', '_', $name))] = $value;
        }
        // Without a body, no content type, as fetch() sends it: the test client would say it is a form.
        $server['CONTENT_TYPE'] = null === $json ? '' : 'application/json';
        $this->client->request($method, $uri, server: $server, content: null === $json ? null : json_encode($json, \JSON_THROW_ON_ERROR));

        return self::decode((string) $this->client->getResponse()->getContent());
    }

    /**
     * @return array<mixed>
     */
    protected static function decode(string $content): array
    {
        if ('' === $content) {
            return [];
        }
        $decoded = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);

        return \is_array($decoded) ? $decoded : self::fail('The API answers with a JSON object or list.');
    }

    /**
     * Reads a value deep in an answer: self::at($pokemon, 'evolution', 'links', 0).
     */
    protected static function at(mixed $data, string|int ...$path): mixed
    {
        foreach ($path as $key) {
            if (!\is_array($data) || !\array_key_exists($key, $data)) {
                self::fail(\sprintf('The answer has no "%s".', implode('.', $path)));
            }
            $data = $data[$key];
        }

        return $data;
    }

    /**
     * Reads some members of each row of a list: one value by row for one key, a list for more.
     *
     * @return list<mixed>
     */
    protected static function pluck(mixed $rows, string ...$keys): array
    {
        self::assertIsList($rows);
        $values = [];
        foreach ($rows as $row) {
            $picked = array_map(static fn (string $key): mixed => self::at($row, $key), $keys);
            $values[] = 1 === \count($picked) ? $picked[0] : $picked;
        }

        return $values;
    }

    protected function register(string $email = 'sacha@example.com', string $password = self::PASSWORD): void
    {
        $this->request('POST', '/api/auth/register', ['email' => $email, 'password' => $password]);
        self::assertResponseStatusCodeSame(201);
    }

    protected function signIn(string $email = 'sacha@example.com', string $password = self::PASSWORD): void
    {
        $this->request('POST', '/api/auth/login', ['email' => $email, 'password' => $password]);
        self::assertResponseIsSuccessful();
    }

    protected function signOut(): void
    {
        $this->request('POST', '/api/auth/logout');
        self::assertResponseStatusCodeSame(204);
    }

    /**
     * Another browser: the client takes these cookies (an empty list for a new browser), and gives back
     * those it had, to switch back later.
     *
     * @param array<Cookie> $cookies the cookies of a browser, as the jar gave them
     *
     * @return array<Cookie> the cookies of the browser left
     */
    protected function switchTo(array $cookies): array
    {
        $jar = $this->client->getCookieJar();
        $left = $jar->all();
        $jar->clear();
        foreach ($cookies as $cookie) {
            $jar->set($cookie);
        }

        return $left;
    }

    protected function connection(): Connection
    {
        $connection = self::getContainer()->get(Connection::class);
        self::assertInstanceOf(Connection::class, $connection);

        return $connection;
    }

    /**
     * @param array<mixed> $problem the answer
     */
    protected static function assertProblem(int $status, string $code, array $problem): void
    {
        self::assertResponseStatusCodeSame($status);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertSame($code, $problem['code'] ?? null);
    }

    /**
     * @param array<mixed> $problem the answer
     *
     * @return array<string, list<string>> codes by field
     */
    protected static function violations(array $problem): array
    {
        self::assertProblem(422, 'invalid_input', $problem);
        $violations = [];
        $list = self::at($problem, 'violations');
        self::assertIsList($list);
        foreach ($list as $violation) {
            $field = self::at($violation, 'field');
            $code = self::at($violation, 'code');
            self::assertIsString($field);
            self::assertIsString($code);
            $violations[$field][] = $code;
        }

        return $violations;
    }

    /**
     * The email of the signed-in account, or null.
     */
    protected function signedInEmail(): mixed
    {
        $account = self::at($this->request('GET', '/api/auth/session'), 'account');

        return null === $account ? null : self::at($account, 'email');
    }
}
