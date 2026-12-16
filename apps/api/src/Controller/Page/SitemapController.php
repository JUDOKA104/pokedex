<?php

declare(strict_types=1);

namespace App\Controller\Page;

use App\Enum\Locale;
use App\Page\SiteOrigin;
use App\Query\PageQuery;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * What search engines may read and list: every public page, in each language, with its translations.
 * The addresses use the origin of the deployment: these answers are cached, by browsers and proxies alike.
 */
final readonly class SitemapController
{
    /** The public pages besides the Pokémon pages, without their language. */
    private const array PAGES = ['', '/compare', '/encounter', '/encounter/wild', '/legal', '/privacy'];

    public function __construct(
        private PageQuery $query,
        private SiteOrigin $origin,
    ) {
    }

    /**
     * Only the sitemap. robots.txt is public and no lock: listing the private parts here would only point
     * them out. They are kept out of search engines by their X-Robots-Tag header and their sign-in.
     */
    #[Route('/robots.txt', name: 'page_robots', methods: ['GET', 'HEAD'])]
    public function robots(): Response
    {
        $text = "User-agent: *\nAllow: /\n\nSitemap: {$this->origin->url('/sitemap.xml')}\n";

        return new Response($text, headers: ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=86400']);
    }

    #[Route('/sitemap.xml', name: 'page_sitemap', methods: ['GET', 'HEAD'])]
    public function sitemap(): Response
    {
        $paths = [...self::PAGES, ...array_map(static fn (string $slug): string => '/pokemon/'.$slug, $this->query->slugs())];

        $xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
        foreach ($paths as $path) {
            foreach (Locale::cases() as $locale) {
                $xml[] = '<url><loc>'.$this->address($locale, $path).'</loc>';
                foreach (Locale::cases() as $alternate) {
                    $xml[] = \sprintf('<xhtml:link rel="alternate" hreflang="%s" href="%s"/>', $alternate->value, $this->address($alternate, $path));
                }
                $xml[] = '</url>';
            }
        }
        $xml[] = '</urlset>';

        return new Response(implode("\n", $xml), headers: ['Content-Type' => 'application/xml; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }

    private function address(Locale $locale, string $path): string
    {
        return htmlspecialchars($this->origin->url('/'.$locale->value.$path), \ENT_XML1 | \ENT_QUOTES, 'UTF-8');
    }
}
