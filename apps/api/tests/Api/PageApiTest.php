<?php

declare(strict_types=1);

namespace App\Tests\Api;

/**
 * The pages of the web app in production, as a search engine or a link preview reads them, without running it.
 */
final class PageApiTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->importPokedex();
    }

    public function testAPokemonPageTellsWhoItShowsInItsLanguage(): void
    {
        $html = $this->page('/en/pokemon/bulbasaur');

        self::assertResponseStatusCodeSame(200);
        self::assertResponseHeaderSame('Cache-Control', 'no-cache, private');
        self::assertStringContainsString('<html lang="en"', $html);
        self::assertStringContainsString('<title>Bulbasaur · Pokédex</title>', $html);
        self::assertMatchesRegularExpression('#<meta name="description" content="No\. 0001 · Seed Pokémon\. [^"]+" />#', $html);
        self::assertSame(1, substr_count($html, 'name="description"'));
        self::assertStringContainsString('<link rel="canonical" href="http://localhost/en/pokemon/bulbasaur" />', $html);
        self::assertStringContainsString('<link rel="alternate" hreflang="fr" href="http://localhost/fr/pokemon/bulbasaur" />', $html);
        self::assertStringContainsString('<link rel="alternate" hreflang="x-default" href="http://localhost/fr/pokemon/bulbasaur" />', $html);
        self::assertStringContainsString('<meta property="og:image" content="https://raw.githubusercontent.com/', $html);
        self::assertStringNotContainsString('noindex', $html);
        self::assertStringContainsString('<div id="root"></div>', $html);
    }

    public function testAnAddressThatShowsNothingIsANotFound(): void
    {
        foreach (['/fr/pokemon/missingno', '/fr/nowhere', '/de', '/pokemon/missingno/more'] as $path) {
            $html = $this->page($path);

            self::assertResponseStatusCodeSame(404, $path);
            self::assertStringContainsString('<meta name="robots" content="noindex" />', $html);
            self::assertResponseHeaderSame('X-Robots-Tag', 'noindex');
            // What the visitor typed is never written back into the page.
            self::assertStringNotContainsString($path, $html, $path);
        }
        self::assertStringContainsString('<title>Page introuvable · Pokédex</title>', $this->page('/fr/nowhere'));
    }

    public function testTheAdministrationIsAnUnknownPage(): void
    {
        // The same page as an address that leads nowhere: the web app shows it to administrators once loaded.
        self::assertSame(str_replace('/fr/nowhere', '/fr/admin', $this->page('/fr/nowhere')), $this->page('/fr/admin'));
        self::assertResponseStatusCodeSame(404);
    }

    public function testPrivatePagesAndAddressesWithoutLanguageAreNotListed(): void
    {
        foreach (['/fr/account', '/en/team', '/fr/login', '/fr/encounter/duel', '/en/encounter/meet', '/fr/team/shared/abcdefghijklmnopqrstuv', '/', '/pokemon/bulbasaur'] as $path) {
            $html = $this->page($path);

            self::assertResponseStatusCodeSame(200, $path);
            self::assertStringContainsString('<meta name="robots" content="noindex" />', $html, $path);
            self::assertStringNotContainsString('hreflang', $html, $path);
        }
        self::assertStringContainsString('<link rel="canonical" href="http://localhost/fr/pokemon/bulbasaur" />', $this->page('/pokemon/bulbasaur'));
    }

    public function testAPublicPageGetsItsTitleAndNotTheHeadersOfTheApi(): void
    {
        $html = $this->page('/fr/legal');

        self::assertStringContainsString('<title>Mentions légales · Pokédex</title>', $html);
        self::assertStringContainsString('<title>Comparer des Pokémon · Pokédex</title>', $this->page('/fr/compare?ids=6,9'));
        self::assertStringContainsString('<title>Wild Pokémon · Pokédex</title>', $this->page('/en/encounter/wild'));
        self::assertStringContainsString('content="Le Pokédex national', $html);
        // The policy of the pages, which allows their own scripts: not the one of the API.
        self::assertResponseHeaderSame('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://raw.githubusercontent.com; media-src 'self' https://raw.githubusercontent.com; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
        self::assertResponseHeaderSame('X-Frame-Options', 'DENY');
        self::assertResponseNotHasHeader('X-Robots-Tag');
    }

    /**
     * The Host header is the client's: an attacker's must not reach the links that caches keep for everyone.
     */
    public function testLinksNeverComeFromTheHostOfTheRequest(): void
    {
        $server = ['HTTP_HOST' => 'attacker.example', 'HTTP_X_FORWARDED_HOST' => 'attacker.example'];
        foreach (['/en/pokemon/bulbasaur', '/sitemap.xml', '/robots.txt', '/.well-known/security.txt'] as $path) {
            $this->client->request('GET', $path, server: $server);
            $content = (string) $this->client->getResponse()->getContent();

            self::assertResponseIsSuccessful($path);
            self::assertStringNotContainsString('attacker', $content, $path);
            self::assertStringContainsString('http://localhost/', $content, $path);
        }
    }

    public function testRobotsPointsToTheSitemapWithoutListingAnything(): void
    {
        $this->client->request('GET', '/robots.txt');

        self::assertSame("User-agent: *\nAllow: /\n\nSitemap: http://localhost/sitemap.xml\n", $this->client->getResponse()->getContent());
    }

    public function testSecurityTxtSaysWhereToReportAFlaw(): void
    {
        $this->client->request('GET', '/.well-known/security.txt');
        $text = (string) $this->client->getResponse()->getContent();

        self::assertResponseHeaderSame('Content-Type', 'text/plain; charset=UTF-8');
        self::assertMatchesRegularExpression('#^Contact: https://github\.com/.+/security/advisories/new$#m', $text);
        self::assertMatchesRegularExpression('#^Expires: \d{4}-\d{2}-\d{2}T#m', $text);
        self::assertStringContainsString('Canonical: http://localhost/.well-known/security.txt', $text);
    }

    public function testTheSitemapListsEveryPublicPageInEachLanguage(): void
    {
        $this->client->request('GET', '/sitemap.xml');
        $xml = (string) $this->client->getResponse()->getContent();

        self::assertResponseHeaderSame('Content-Type', 'application/xml; charset=UTF-8');
        self::assertNotFalse(simplexml_load_string($xml));
        self::assertStringContainsString('<loc>http://localhost/fr/pokemon/venusaur-mega</loc>', $xml);
        self::assertStringContainsString('<xhtml:link rel="alternate" hreflang="en" href="http://localhost/en/legal"/>', $xml);
        self::assertStringContainsString('<loc>http://localhost/en/encounter/wild</loc>', $xml);
        self::assertStringNotContainsString('/account', $xml);
        self::assertStringNotContainsString('/encounter/meet', $xml);
    }

    private function page(string $path): string
    {
        $this->client->request('GET', $path);

        return (string) $this->client->getResponse()->getContent();
    }
}
