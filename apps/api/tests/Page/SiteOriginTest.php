<?php

declare(strict_types=1);

namespace App\Tests\Page;

use App\Page\SiteOrigin;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The public address of the site, as the deployment gives it (DEFAULT_URI).
 */
final class SiteOriginTest extends TestCase
{
    /**
     * @return iterable<string, array{string, string}>
     */
    public static function addresses(): iterable
    {
        yield 'the port of compose.yaml' => ['http://localhost:8080', 'http://localhost:8080'];
        yield 'port 80, as PORT=80 gives it' => ['http://localhost:80', 'http://localhost'];
        yield 'port 443 in https' => ['https://Pokedex.Example:443/', 'https://pokedex.example'];
        yield '443 in http is not the default' => ['http://localhost:443', 'http://localhost:443'];
    }

    #[DataProvider('addresses')]
    public function testKeepsTheOriginWithoutItsDefaultPort(string $uri, string $origin): void
    {
        $site = new SiteOrigin($uri);

        self::assertSame($origin, $site->value);
        self::assertSame($origin.'/sitemap.xml', $site->url('/sitemap.xml'));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidAddresses(): iterable
    {
        yield 'a user alone' => ['http://attacker@localhost'];
        yield 'a password' => ['http://user:secret@localhost'];
        yield 'a query' => ['http://localhost?next=evil'];
        yield 'a fragment' => ['http://localhost#top'];
        yield 'a path' => ['http://localhost/pokedex'];
        yield 'another scheme' => ['javascript://localhost'];
        yield 'no host' => ['http://'];
    }

    #[DataProvider('invalidAddresses')]
    public function testRefusesWhatIsNotAnOrigin(string $uri): void
    {
        $this->expectException(InvalidArgumentException::class);

        new SiteOrigin($uri);
    }
}
