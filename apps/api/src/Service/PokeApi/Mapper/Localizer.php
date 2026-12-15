<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Service\PokeApi\Payload;

/**
 * Picks the French text of a PokéAPI resource, or the English one when there is no French text.
 */
final readonly class Localizer
{
    private const array LANGUAGES = ['fr', 'en'];

    /**
     * @param list<Payload> $entries such as [{"name": "Bulbizarre", "language": {"name": "fr"}}]
     * @param string        $field   the translated field, such as "name"
     */
    public function translate(array $entries, string $field = 'name'): ?string
    {
        $values = [];
        foreach ($entries as $entry) {
            $values[$entry->string('language.name')] ??= $entry->string($field);
        }

        foreach (self::LANGUAGES as $language) {
            if (isset($values[$language]) && '' !== $values[$language]) {
                return $values[$language];
            }
        }

        return null;
    }

    /**
     * The most recent game text, on a single line.
     *
     * @param list<Payload> $entries flavor text entries, oldest game first
     */
    public function latestText(array $entries, string $field = 'flavor_text'): ?string
    {
        foreach (self::LANGUAGES as $language) {
            $texts = array_filter($entries, static fn (Payload $entry): bool => $language === $entry->string('language.name'));
            if ([] !== $texts) {
                // Game texts break lines with "\n" or "\f", and words with a soft hyphen before the break.
                return trim((string) preg_replace(['/\x{AD}[\n\f]/u', '/[\n\f\r\t ]+/u'], ['', ' '], array_last($texts)->string($field)));
            }
        }

        return null;
    }
}
