<?php

declare(strict_types=1);

namespace App\Page;

use InvalidArgumentException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * The public address of the site, such as https://pokedex.example: set by the deployment (DEFAULT_URI), never
 * read from the request. The Host header is chosen by the client: an attacker who sends his own would get
 * the links of the pages, the sitemap and robots.txt pointing to his site, and a cache in front of the site
 * would then serve them to everyone.
 */
final readonly class SiteOrigin
{
    /** The port each scheme uses when the address gives none: written, it would only clutter the links. */
    private const array DEFAULT_PORTS = ['http' => 80, 'https' => 443];

    public string $value;

    public function __construct(
        #[Autowire(env: 'DEFAULT_URI')]
        string $uri,
    ) {
        $parts = parse_url($uri);
        $valid = \is_array($parts)
            && \in_array($parts['scheme'] ?? null, ['http', 'https'], true)
            && isset($parts['host'])
            && !isset($parts['user']) && !isset($parts['pass']) && !isset($parts['query']) && !isset($parts['fragment'])
            && '' === trim($parts['path'] ?? '', '/');
        if (!$valid) {
            throw new InvalidArgumentException(\sprintf('DEFAULT_URI must be the address of the site, such as https://pokedex.example: "%s" is not.', $uri));
        }

        // PORT=80 (compose.yaml) gives http://localhost, not http://localhost:80.
        $port = $parts['port'] ?? self::DEFAULT_PORTS[$parts['scheme']];
        $this->value = \sprintf('%s://%s%s', $parts['scheme'], strtolower($parts['host']), self::DEFAULT_PORTS[$parts['scheme']] === $port ? '' : ':'.$port);
    }

    /** An address of the site: an absolute one is kept, a path gets the origin. */
    public function url(string $path): string
    {
        return str_starts_with($path, '/') ? $this->value.$path : $path;
    }
}
