<?php

declare(strict_types=1);

namespace App\Service\PokeApi\Mapper;

use App\Service\PokeApi\Payload;
use App\Service\PokeApi\Record\FormRecord;

/**
 * Reads "pokemon-form/{id}".
 */
final readonly class FormMapper
{
    public function __construct(
        private Localizer $localizer,
    ) {
    }

    public function map(Payload $form): FormRecord
    {
        return new FormRecord(
            id: $form->int('id'),
            name: $this->localizer->translate($form->list('names')),
            formName: $this->localizer->translate($form->list('form_names')),
            isMega: $form->bool('is_mega'),
            isBattleOnly: $form->bool('is_battle_only'),
        );
    }
}
