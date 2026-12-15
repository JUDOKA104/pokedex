<?php

declare(strict_types=1);

namespace App\Tests\Service\PokeApi\Mapper;

use App\Service\PokeApi\Mapper\Localizer;
use App\Service\PokeApi\Payload;
use PHPUnit\Framework\TestCase;

final class LocalizerTest extends TestCase
{
    public function testPrefersFrenchThenEnglish(): void
    {
        $localizer = new Localizer();

        self::assertSame('Bulbizarre', $localizer->translate(self::entries(['en' => 'Bulbasaur', 'fr' => 'Bulbizarre', 'ja' => 'フシギダネ'])));
        self::assertSame('Bulbasaur', $localizer->translate(self::entries(['en' => 'Bulbasaur', 'ja' => 'フシギダネ'])));
        self::assertNull($localizer->translate(self::entries(['ja' => 'フシギダネ'])));
    }

    public function testTakesTheLatestGameTextOnOneLine(): void
    {
        $entries = [
            new Payload(['flavor_text' => 'Ancien texte.', 'language' => ['name' => 'fr']], 'test'),
            // Game texts break lines with "\n" and "\f", and cut words with a soft hyphen.
            new Payload(['flavor_text' => "Une graine\nétrange a été plan\u{AD}\ftée sur son dos.", 'language' => ['name' => 'fr']], 'test'),
            new Payload(['flavor_text' => 'A strange seed.', 'language' => ['name' => 'en']], 'test'),
        ];

        self::assertSame('Une graine étrange a été plantée sur son dos.', new Localizer()->latestText($entries));
    }

    /**
     * @param array<string, string> $names by language
     *
     * @return list<Payload>
     */
    private static function entries(array $names): array
    {
        return array_map(
            static fn (string $language, string $name): Payload => new Payload(['name' => $name, 'language' => ['name' => $language]], 'test'),
            array_keys($names),
            array_values($names),
        );
    }
}
