<?php

declare(strict_types=1);

namespace App\Service\PokeApi;

use Generator;
use LogicException;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Reads PokéAPI resources, many at a time.
 */
final readonly class PokeApiClient
{
    /** Requests in flight at once: fast, while staying fair with a free public API. */
    private const int CONCURRENCY = 24;

    public function __construct(
        #[Target('pokeapi.client')]
        private HttpClientInterface $pokeapiClient,
    ) {
    }

    /**
     * Every identifier of each resource, in ascending order. The lists are requested together.
     *
     * @param list<string> $resources such as ["pokemon-species"]
     *
     * @return array<string, list<int>> by resource
     */
    public function ids(array $resources): array
    {
        // A limit above any count: the whole list in one page.
        $responses = [];
        foreach ($resources as $resource) {
            $responses[$resource] = $this->pokeapiClient->request('GET', $resource, ['query' => ['limit' => 100_000]]);
        }

        $ids = [];
        foreach ($responses as $resource => $response) {
            $ids[$resource] = array_map(static fn (Payload $item): int => $item->idFromUrl('url'), new Payload($response->toArray(), $resource)->list('results'));
            sort($ids[$resource]);
        }

        return $ids;
    }

    /**
     * Fetches every item, CONCURRENCY at a time, and yields each one as soon as it arrives, keyed by its resource.
     *
     * @param array<string, list<int>> $ids identifiers by resource, such as ['pokemon' => [1, 2]]
     *
     * @return Generator<string, Payload>
     */
    public function fetchAll(array $ids): Generator
    {
        $paths = [];
        foreach ($ids as $resource => $resourceIds) {
            foreach ($resourceIds as $id) {
                $paths[\sprintf('%s/%d', $resource, $id)] = $resource;
            }
        }

        $queue = array_keys($paths);
        $next = 0;
        /** @var array<string, ResponseInterface> $running by path */
        $running = [];
        while ($next < \count($queue) || [] !== $running) {
            for (; $next < \count($queue) && \count($running) < self::CONCURRENCY; ++$next) {
                $running[$queue[$next]] = $this->pokeapiClient->request('GET', $queue[$next], ['user_data' => $queue[$next]]);
            }

            foreach ($this->pokeapiClient->stream($running) as $response => $chunk) {
                if ($chunk->isLast()) {
                    $path = $response->getInfo('user_data');
                    if (!\is_string($path) || !isset($paths[$path])) {
                        throw new LogicException('A response has lost the path of its request.');
                    }
                    unset($running[$path]);

                    yield $paths[$path] => new Payload($response->toArray(), $path);

                    // Back to the outer loop, to start the next request.
                    break;
                }
            }
        }
    }
}
