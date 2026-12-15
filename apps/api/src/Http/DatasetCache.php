<?php

declare(strict_types=1);

namespace App\Http;

use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * HTTP caching of the data that only an import changes, such as the Pokédex.
 *
 * The ETag comes from the date of the last change of the data set: a browser or a proxy that already has
 * the answer gets "304 Not Modified" without the query running. The answers are public, fresh for
 * five minutes, then served stale for a day while they are checked again in the background.
 * Compressed by Apache, the index of the Pokédex weighs about 60 KB.
 */
final readonly class DatasetCache
{
    public function __construct(
        private Connection $connection,
    ) {
    }

    /**
     * @param callable(): ?string $json the answer, null when there is nothing at this address
     *
     * @return Response|null null when $json finds nothing
     */
    public function respond(Request $request, string $dataset, callable $json): ?Response
    {
        $version = $this->connection->fetchOne('SELECT updated_at FROM dataset WHERE name = ?', [$dataset]);
        $response = new Response(headers: ['Content-Type' => 'application/json']);
        // Weak: Apache compresses the answer, which stays the same version of the data.
        $response->setEtag(hash('xxh128', \sprintf('%s|%s|%s', $dataset, \is_string($version) ? $version : 'empty', $request->getRequestUri())), true);
        $response->setCache(['public' => true, 'max_age' => 300, 'stale_while_revalidate' => 86400]);
        if ($response->isNotModified($request)) {
            return $response;
        }

        $content = $json();
        if (null === $content) {
            return null;
        }

        return $response->setContent($content);
    }
}
