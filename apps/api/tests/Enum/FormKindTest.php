<?php

declare(strict_types=1);

namespace App\Tests\Enum;

use App\Enum\FormKind;
use App\Enum\LearnMethod;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class FormKindTest extends TestCase
{
    /**
     * @return iterable<string, array{string, bool, bool, FormKind}>
     */
    public static function forms(): iterable
    {
        yield 'the default form' => ['venusaur', true, false, FormKind::Default];
        yield 'a Mega Evolution' => ['charizard-mega-x', false, true, FormKind::Mega];
        yield 'a Gigantamax form' => ['venusaur-gmax', false, false, FormKind::Gigantamax];
        yield 'a regional form' => ['raichu-alola', false, false, FormKind::Regional];
        yield 'a regional breed' => ['tauros-paldea-combat-breed', false, false, FormKind::Regional];
        yield 'a regional totem' => ['raticate-totem-alola', false, false, FormKind::Other];
        yield 'a cap named after a region' => ['pikachu-alola-cap', false, false, FormKind::Other];
        yield 'any other form' => ['deoxys-attack', false, false, FormKind::Other];
    }

    #[DataProvider('forms')]
    public function testTellsWhatAFormIs(string $slug, bool $isDefault, bool $isMega, FormKind $kind): void
    {
        self::assertSame($kind, FormKind::of($slug, $isDefault, $isMega));
    }

    public function testRareLearnMethodsAreOther(): void
    {
        self::assertSame(LearnMethod::Machine, LearnMethod::fromSlug('machine'));
        self::assertSame(LearnMethod::Other, LearnMethod::fromSlug('form-change'));
    }
}
