<?php

declare(strict_types=1);

namespace App\Page;

use App\Enum\Locale;
use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * The page of the web app built by Vite (public/index.html in the production image), with the title, the
 * description, the language links and the link preview of one address: what search engines and the apps
 * that show a link read, without running the app.
 *
 * Every value is escaped for HTML, and the page is filled by callbacks: a "$1" or "\1" in a text stays text.
 * The links use the origin of the deployment, never the Host header of the request (see SiteOrigin).
 */
final readonly class PageShell
{
    public function __construct(
        #[Autowire('%app.page_shell%')]
        private string $file,
        private SiteOrigin $origin,
    ) {
    }

    public function render(PageMeta $page): string
    {
        $html = @file_get_contents($this->file);
        if (false === $html) {
            throw new RuntimeException(\sprintf('The page of the web app is missing: %s. Build the web app first.', $this->file));
        }

        $html = $this->replace('/<html lang="[^"]*"/', \sprintf('<html lang="%s"', $page->locale->value), $html);
        $html = $this->replace('#<meta\s+name="description"[^>]*>\s*#', '', $html);
        $html = $this->replace('#<title>.*?</title>#s', '<title>'.$this->escape($page->title).'</title>', $html);

        return $this->replace('#</head>#', implode("\n    ", $this->tags($page))."\n  </head>", $html);
    }

    /**
     * @return list<string>
     */
    private function tags(PageMeta $page): array
    {
        // Only an address that shows something gets its links: the path of a 404 is whatever the visitor typed.
        $found = 200 === $page->status;
        $url = $this->origin->url($this->address($page->locale, $page->path));

        return array_values(array_filter([
            $this->meta('name', 'description', $page->description),
            $page->indexable ? null : $this->meta('name', 'robots', 'noindex'),
            $found ? $this->link('canonical', $url) : null,
            ...($page->indexable ? $this->alternates($page) : []),
            $this->meta('property', 'og:type', 'website'),
            $this->meta('property', 'og:site_name', 'Pokédex'),
            $this->meta('property', 'og:title', $page->title),
            $this->meta('property', 'og:description', $page->description),
            $found ? $this->meta('property', 'og:url', $url) : null,
            $this->meta('property', 'og:locale', Locale::French === $page->locale ? 'fr_FR' : 'en_US'),
            $this->meta('property', 'og:image', $this->origin->url($page->image ?? '/icon-512.png')),
            $this->meta('name', 'twitter:card', null === $page->image ? 'summary' : 'summary_large_image'),
        ]));
    }

    /**
     * The same page in each language, and the one to show a visitor whose language is neither.
     *
     * @return list<string>
     */
    private function alternates(PageMeta $page): array
    {
        $links = array_map(
            fn (Locale $locale): string => $this->link('alternate', $this->origin->url($this->address($locale, $page->path)), $locale->value),
            Locale::cases(),
        );
        $links[] = $this->link('alternate', $this->origin->url($this->address(Locale::French, $page->path)), 'x-default');

        return $links;
    }

    /** Replaces the first match with a fixed text: no reference ($1, \1) of the text is ever read. */
    private function replace(string $pattern, string $text, string $html): string
    {
        return preg_replace_callback($pattern, static fn (): string => $text, $html, 1) ?? $html;
    }

    private function address(Locale $locale, string $path): string
    {
        return '/'.$locale->value.$path;
    }

    private function meta(string $attribute, string $name, string $content): string
    {
        return \sprintf('<meta %s="%s" content="%s" />', $attribute, $name, $this->escape($content));
    }

    private function link(string $rel, string $href, ?string $language = null): string
    {
        $hreflang = null === $language ? '' : \sprintf(' hreflang="%s"', $language);

        return \sprintf('<link rel="%s"%s href="%s" />', $rel, $hreflang, $this->escape($href));
    }

    private function escape(string $text): string
    {
        return htmlspecialchars($text, \ENT_QUOTES | \ENT_SUBSTITUTE | \ENT_HTML5, 'UTF-8');
    }
}
