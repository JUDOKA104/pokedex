<?php

declare(strict_types=1);

namespace App\Page;

use App\Enum\Locale;
use App\Query\PageQuery;

/**
 * Tells what an address of the web app shows, as its router does (apps/web/src/app/routes.tsx):
 * its status, title and description, and whether search engines should list it.
 */
final readonly class PageResolver
{
    /**
     * The pages that belong to a visitor: never listed by a search engine. Not the administration: its page
     * answers as an unknown address (404) to everyone, the web app shows it to administrators once loaded.
     */
    private const array PRIVATE_PAGES = ['team', 'login', 'register', 'account', 'encounter/duel', 'encounter/meet'];

    /** The pages anyone may find, besides the home page and the Pokémon pages. */
    private const array PUBLIC_PAGES = ['legal', 'privacy', 'compare', 'encounter', 'encounter/wild'];

    /** A description longer than this is cut: search engines show about this much. */
    private const int DESCRIPTION_LENGTH = 160;

    public function __construct(
        private PageQuery $query,
    ) {
    }

    /**
     * @param string $path the path of the request, such as /fr/pokemon/pikachu
     */
    public function resolve(string $path): PageMeta
    {
        $segments = explode('/', trim($path, '/'));
        $locale = Locale::tryFrom($segments[0]);
        if (null === $locale) {
            // An address without language (an old link, a share link): the web app opens it in the visitor's.
            $page = $this->page(Locale::French, trim($path, '/'));

            return new PageMeta($page->status, Locale::French, $page->path, $page->title, $page->description, false, localized: false);
        }

        return $this->page($locale, implode('/', \array_slice($segments, 1)));
    }

    private function page(Locale $locale, string $rest): PageMeta
    {
        if ('' === $rest) {
            return new PageMeta(200, $locale, '', PageTexts::title('', $locale), PageTexts::description($locale), true);
        }
        if (\in_array($rest, self::PUBLIC_PAGES, true) || \in_array($rest, self::PRIVATE_PAGES, true)) {
            $public = \in_array($rest, self::PUBLIC_PAGES, true);

            return new PageMeta(200, $locale, '/'.$rest, PageTexts::title($rest, $locale), PageTexts::description($locale), $public);
        }
        if (1 === preg_match('#^team/shared/[\w-]{22}$#', $rest)) {
            return new PageMeta(200, $locale, '/'.$rest, PageTexts::title('team/shared', $locale), PageTexts::description($locale), false);
        }
        if (1 === preg_match('#^pokemon/([a-z0-9-]{1,50})$#', $rest, $match)) {
            $pokemon = $this->query->pokemon($match[1], $locale);
            if (null !== $pokemon) {
                return new PageMeta(200, $locale, '/'.$rest, $pokemon['name'].' · Pokédex', $this->describe($pokemon, $locale), true, $pokemon['artwork']);
            }
        }

        return new PageMeta(404, $locale, '/'.$rest, PageTexts::title('not-found', $locale), PageTexts::description($locale), false);
    }

    /**
     * "N° 0006 · Pokémon Flamme. Il crache un feu…", cut at a word.
     *
     * @param array{name: string, number: int, genus: ?string, description: ?string, artwork: ?string} $pokemon
     */
    private function describe(array $pokemon, Locale $locale): string
    {
        $text = implode(' · ', array_filter([\sprintf(PageTexts::NUMBER[$locale->value], $pokemon['number']), $pokemon['genus']]));
        $text .= null === $pokemon['description'] ? '' : '. '.preg_replace('/\s+/', ' ', $pokemon['description']);
        if (mb_strlen($text) <= self::DESCRIPTION_LENGTH) {
            return $text;
        }

        $cut = mb_substr($text, 0, self::DESCRIPTION_LENGTH - 1);

        return mb_substr($cut, 0, (int) mb_strrpos($cut, ' ')).'…';
    }
}
