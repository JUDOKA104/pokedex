<?php

declare(strict_types=1);

namespace App\Page;

use App\Enum\Locale;

/**
 * What the page of an address tells before the web app runs: search engines and link previews read it.
 */
final readonly class PageMeta
{
    /**
     * @param string  $path      the address without its language, such as /pokemon/pikachu ('' for the home page)
     * @param ?string $image     a path of the site or an absolute address, for the link previews
     * @param bool    $localized false for an address without language, which the web app sends to the visitor's
     */
    public function __construct(
        public int $status,
        public Locale $locale,
        public string $path,
        public string $title,
        public string $description,
        public bool $indexable,
        public ?string $image = null,
        public bool $localized = true,
    ) {
    }
}
