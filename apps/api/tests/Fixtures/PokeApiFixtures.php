<?php

declare(strict_types=1);

namespace App\Tests\Fixtures;

use App\Service\PokeApi\Payload;
use LogicException;
use Symfony\Component\HttpClient\Response\MockResponse;

/**
 * A small copy of PokéAPI, in PokeApi/: the Bulbizarre family, with Méga-Florizarre and Florizarre Gigamax,
 * their types, abilities, moves and egg groups, and five games. Each file is a real response,
 * cut down to the fields the import reads, and to three moves in those five games.
 *
 * In the test environment, it answers every request of the HTTP client (see config/packages/http_client.yaml).
 */
final class PokeApiFixtures
{
    /**
     * @param string $path such as "pokemon/1"
     */
    public static function payload(string $path): Payload
    {
        return new Payload(self::data($path), $path);
    }

    /**
     * The decoded response, to change it before reading it as a payload.
     *
     * @param string $path such as "pokemon/1"
     *
     * @return array<mixed>
     */
    public static function data(string $path): array
    {
        $data = json_decode(self::read($path) ?? throw new LogicException(\sprintf('No fixture for "%s".', $path)), true, flags: \JSON_THROW_ON_ERROR);

        return \is_array($data) ? $data : throw new LogicException(\sprintf('The fixture "%s" is not an object.', $path));
    }

    /**
     * Answers "https://pokeapi.co/api/v2/pokemon/1" with PokeApi/pokemon/1.json, and anything else with a 404.
     */
    public function __invoke(string $method, string $url): MockResponse
    {
        $path = (string) parse_url($url, \PHP_URL_PATH);
        $body = 'GET' === $method ? self::read(substr($path, \strlen('/api/v2/'))) : null;

        return null === $body ? new MockResponse('{}', ['http_code' => 404]) : new MockResponse($body);
    }

    private static function read(string $path): ?string
    {
        $file = \sprintf('%s/PokeApi/%s.json', __DIR__, $path);

        return is_file($file) ? (string) file_get_contents($file) : null;
    }
}
