<?php

declare(strict_types=1);

namespace App\Tests\Service\PokeApi;

use App\Service\PokeApi\Payload;
use App\Service\PokeApi\UnexpectedPayload;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class PayloadTest extends TestCase
{
    private Payload $payload;

    protected function setUp(): void
    {
        $this->payload = new Payload([
            'id' => 25,
            'name' => 'pikachu',
            'is_default' => true,
            'base_experience' => null,
            'species' => ['url' => 'https://pokeapi.co/api/v2/pokemon-species/25/'],
            'types' => [['slot' => 1]],
        ], 'pokemon/25');
    }

    public function testReadsTypedValuesByPath(): void
    {
        self::assertSame(25, $this->payload->int('id'));
        self::assertSame('pikachu', $this->payload->string('name'));
        self::assertTrue($this->payload->bool('is_default'));
        self::assertSame(25, $this->payload->idFromUrl('species.url'));
        self::assertSame(1, $this->payload->list('types')[0]->int('slot'));
    }

    public function testNullableValuesAcceptNullOrNothing(): void
    {
        self::assertNull($this->payload->nullableInt('base_experience'));
        self::assertNull($this->payload->nullableString('sprites.front_default'));
        self::assertNull($this->payload->nullableIdFromUrl('evolves_from_species.url'));
    }

    /**
     * @return iterable<string, array{callable(Payload): mixed, string}>
     */
    public static function unexpectedValues(): iterable
    {
        yield 'a missing value' => [static fn (Payload $payload): int => $payload->int('order'), 'expected a value at "order"'];
        yield 'a string for an integer' => [static fn (Payload $payload): int => $payload->int('name'), 'expected an integer at "name"'];
        yield 'an object for a list' => [static fn (Payload $payload): array => $payload->list('species'), 'expected a list at "species"'];
        yield 'a URL without an identifier' => [static fn (Payload $payload): int => $payload->idFromUrl('name'), 'expected a resource URL at "name"'];
    }

    /**
     * @param callable(Payload): mixed $read
     */
    #[DataProvider('unexpectedValues')]
    public function testAnUnexpectedValueFailsLoudly(callable $read, string $message): void
    {
        $this->expectException(UnexpectedPayload::class);
        $this->expectExceptionMessage('PokéAPI pokemon/25: '.$message);

        $read($this->payload);
    }
}
