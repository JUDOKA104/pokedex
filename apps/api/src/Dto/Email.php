<?php

declare(strict_types=1);

namespace App\Dto;

use Attribute;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * The rules of an email address. Nothing is sent to it: it identifies the account.
 */
#[Attribute(Attribute::TARGET_PROPERTY | Attribute::TARGET_PARAMETER)]
final class Email extends Assert\Compound
{
    protected function getConstraints(array $options): array
    {
        return [
            // The account keeps it trimmed and in lowercase (User::normalizeEmail): the rules check that form.
            new Assert\NotBlank(normalizer: 'trim'),
            new Assert\Length(max: 180, normalizer: 'trim'),
            new Assert\Email(mode: Assert\Email::VALIDATION_MODE_HTML5, normalizer: 'trim'),
        ];
    }
}
