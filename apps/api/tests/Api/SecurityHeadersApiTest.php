<?php

declare(strict_types=1);

namespace App\Tests\Api;

/**
 * Every answer of the API, errors included, forbids the browser to run, frame or guess anything from it.
 */
final class SecurityHeadersApiTest extends ApiTestCase
{
    public function testEveryAnswerCarriesTheSecurityHeaders(): void
    {
        // An encoded address reaches the API all the same: it gets the headers of the API, not of a page.
        foreach (['/api/health', '/api/nowhere', '/%61pi/health'] as $uri) {
            $this->request('GET', $uri);

            self::assertResponseHeaderSame('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
            self::assertResponseHeaderSame('X-Content-Type-Options', 'nosniff');
            self::assertResponseHeaderSame('X-Frame-Options', 'DENY');
            self::assertResponseHeaderSame('Cross-Origin-Resource-Policy', 'same-origin');
            self::assertResponseHeaderSame('X-Robots-Tag', 'noindex');
            self::assertResponseNotHasHeader('Strict-Transport-Security');
        }
    }

    public function testHttpsAsksTheBrowserToStayOnHttps(): void
    {
        $this->client->request('GET', '/api/health', server: ['HTTPS' => 'on', 'HTTP_ACCEPT' => 'application/json']);

        self::assertResponseHeaderSame('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
    }

    public function testAnErrorSaysNothingOfTheInsideOfTheApi(): void
    {
        // Neither the address asked, nor the Host that came with it.
        $missing = $this->request('GET', '/api/nowhere');
        self::assertResponseStatusCodeSame(404);
        self::assertStringNotContainsString('nowhere', (string) json_encode($missing));
        self::assertStringNotContainsString('localhost', (string) json_encode($missing));
    }
}
