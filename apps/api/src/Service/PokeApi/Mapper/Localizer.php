<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Enum\Locale;
use App\Service\PokeApi\Payload;

/**
 * Picks the texts of a PokéAPI resource in each language of the site.
 * A text missing in a language falls back to English, the reference language of PokéAPI.
 */
final readonly class Localizer
{
    private const string FALLBACK = 'en';

    /**
     * @param list<Payload> $entries such as [{"name": "Bulbizarre", "language": {"name": "fr"}}]
     * @param string        $field   the translated field, such as "name"
     *
     * @return array<string, string|null> by locale
     */
    public function texts(array $entries, string $field = 'name'): array
    {
        $texts = [];
        foreach ($entries as $entry) {
            $text = $entry->string($field);
            if ('' !== $text) {
                $texts[$entry->string('language.name')] ??= $text;
            }
        }

        return $this->byLocale($texts);
    }

    /**
     * Names never miss: without a text in any language, the slug stands in.
     *
     * @param list<Payload> $entries
     *
     * @return array<string, string> by locale
     */
    public function names(array $entries, string $slug): array
    {
        return array_map(static fn (?string $name): string => $name ?? $slug, $this->texts($entries));
    }

    /**
     * The most recent game text in each language, on a single line.
     *
     * @param list<Payload> $entries flavor text entries, oldest game first
     *
     * @return array<string, string|null> by locale
     */
    public function latestTexts(array $entries, string $field = 'flavor_text'): array
    {
        $texts = [];
        foreach ($entries as $entry) {
            // Game texts break lines with "\n" or "\f", and words with a soft hyphen before the break.
            $texts[$entry->string('language.name')] = trim((string) preg_replace(['/\x{AD}[\n\f]/u', '/[\n\f\r\t ]+/u'], ['', ' '], $entry->string($field)));
        }

        return $this->byLocale(array_filter($texts, static fn (string $text): bool => '' !== $text));
    }

    /**
     * @param array<string, string> $texts by PokéAPI language
     *
     * @return array<string, string|null> by locale of the site
     */
    private function byLocale(array $texts): array
    {
        $byLocale = [];
        foreach (Locale::cases() as $locale) {
            $byLocale[$locale->value] = $texts[$locale->value] ?? $texts[self::FALLBACK] ?? null;
        }

        return $byLocale;
    }
}
