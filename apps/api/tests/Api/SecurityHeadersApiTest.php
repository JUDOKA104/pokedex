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
        foreach (['/api/health', '/api/nowhere'] as $uri) {
            $this->request('GET', $uri);

            self::assertResponseHeaderSame('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
            self::assertResponseHeaderSame('X-Content-Type-Options', 'nosniff');
            self::assertResponseHeaderSame('X-Frame-Options', 'DENY');
            self::assertResponseHeaderSame('Cross-Origin-Resource-Policy', 'same-origin');
            self::assertResponseNotHasHeader('Strict-Transport-Security');
        }
    }

    public function testHttpsAsksTheBrowserToStayOnHttps(): void
    {
        $this->client->request('GET', '/api/health', server: ['HTTPS' => 'on', 'HTTP_ACCEPT' => 'application/json']);

        self::assertResponseHeaderSame('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
    }
}
