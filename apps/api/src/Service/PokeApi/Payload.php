<?php

declare(strict_types=1);

namespace App\Service\PokeApi;

/**
 * Typed read access to a decoded PokéAPI response, by dotted path ("sprites.front_default").
 * A missing or mistyped value raises UnexpectedPayload, so a change in PokéAPI fails loudly.
 */
final readonly class Payload
{
    /**
     * @param array<mixed> $data
     */
    public function __construct(
        private array $data,
        /** Where the data comes from, for error messages, such as "pokemon/1". */
        public string $source,
    ) {
    }

    public function int(string $path): int
    {
        $value = $this->value($path);

        return \is_int($value) ? $value : throw $this->unexpected($path, 'an integer');
    }

    /**
     * Returns null when the value is null or missing.
     */
    public function nullableInt(string $path): ?int
    {
        $value = $this->find($path);

        return null === $value || \is_int($value) ? $value : throw $this->unexpected($path, 'an integer or null');
    }

    public function bool(string $path): bool
    {
        $value = $this->value($path);

        return \is_bool($value) ? $value : throw $this->unexpected($path, 'a boolean');
    }

    public function string(string $path): string
    {
        $value = $this->value($path);

        return \is_string($value) ? $value : throw $this->unexpected($path, 'a string');
    }

    /**
     * Returns null when the value is null or missing.
     */
    public function nullableString(string $path): ?string
    {
        $value = $this->find($path);

        return null === $value || \is_string($value) ? $value : throw $this->unexpected($path, 'a string or null');
    }

    /**
     * @return list<self>
     */
    public function list(string $path): array
    {
        $value = $this->value($path);
        if (!\is_array($value) || !array_is_list($value)) {
            throw $this->unexpected($path, 'a list');
        }

        return array_map(
            fn (mixed $item, int $index): self => \is_array($item)
                ? new self($item, $this->source)
                : throw $this->unexpected(\sprintf('%s.%d', $path, $index), 'an object'),
            $value,
            array_keys($value),
        );
    }

    /**
     * The identifier at the end of a resource URL, such as 12 for "https://pokeapi.co/api/v2/type/12/".
     */
    public function idFromUrl(string $path): int
    {
        return $this->nullableIdFromUrl($path) ?? throw $this->unexpected($path, 'a resource URL');
    }

    /**
     * Same as idFromUrl(), for an optional resource: null when there is none.
     */
    public function nullableIdFromUrl(string $path): ?int
    {
        $url = $this->nullableString($path);
        if (null === $url) {
            return null;
        }

        return 1 === preg_match('~/(\d+)/?$~', $url, $matches) ? (int) $matches[1] : throw $this->unexpected($path, 'a resource URL');
    }

    /**
     * The value at the path as decoded, whatever its type, or null when it is missing.
     */
    public function raw(string $path): mixed
    {
        return $this->find($path);
    }

    /**
     * @return list<string> the keys of the object at the root
     */
    public function keys(): array
    {
        return array_map(strval(...), array_keys($this->data));
    }

    private function value(string $path): mixed
    {
        return $this->find($path) ?? throw $this->unexpected($path, 'a value');
    }

    private function find(string $path): mixed
    {
        $value = $this->data;
        foreach (explode('.', $path) as $key) {
            if (!\is_array($value) || !\array_key_exists($key, $value)) {
                return null;
            }
            $value = $value[$key];
        }

        return $value;
    }

    private function unexpected(string $path, string $expected): UnexpectedPayload
    {
        return new UnexpectedPayload(\sprintf('PokéAPI %s: expected %s at "%s".', $this->source, $expected, $path));
    }
}
