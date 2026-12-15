<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Record;

/**
 * What the import keeps from "pokemon-form/{id}": the French names of a form.
 */
final readonly class FormRecord
{
    public function __construct(
        public int $id,
        /** Full name, such as "Méga-Florizarre", when PokéAPI has one. */
        public ?string $name,
        /** Name of the form alone, such as "Forme Gigamax". */
        public ?string $formName,
        public bool $isMega,
        public bool $isBattleOnly,
    ) {
    }
}
