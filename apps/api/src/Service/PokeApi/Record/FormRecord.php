<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * What the import keeps from "pokemon-form/{id}": the names of a form.
 */
final readonly class FormRecord
{
    public function __construct(
        public int $id,
        /** @var array<string, string|null> full names by locale, such as "Méga-Florizarre", when PokéAPI has one */
        public array $names,
        /** @var array<string, string|null> names of the form alone by locale, such as "Forme Gigamax" */
        public array $formNames,
        public bool $isMega,
        public bool $isBattleOnly,
    ) {
    }
}
