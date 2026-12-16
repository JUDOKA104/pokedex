<?php

declare(strict_types=1);

namespace App\Controller\Page;

use App\Page\SiteOrigin;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Where to report a flaw (RFC 9116): a private report on GitHub, and the policy of the repository.
 */
final readonly class SecurityTxtController
{
    private const string REPOSITORY = 'https://github.com/JUDOKA104/pokedex';

    /** The file must be reviewed before this date (at most a year ahead, says the RFC). */
    private const string EXPIRES = '2027-12-16T00:00:00Z';

    public function __construct(
        private SiteOrigin $origin,
    ) {
    }

    #[Route('/.well-known/security.txt', name: 'page_security_txt', methods: ['GET', 'HEAD'])]
    public function __invoke(): Response
    {
        $text = implode("\n", [
            'Contact: '.self::REPOSITORY.'/security/advisories/new',
            'Expires: '.self::EXPIRES,
            'Policy: '.self::REPOSITORY.'/blob/main/SECURITY.md',
            'Preferred-Languages: fr, en',
            'Canonical: '.$this->origin->url('/.well-known/security.txt'),
            '',
        ]);

        return new Response($text, headers: ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=86400']);
    }
}
