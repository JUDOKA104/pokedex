<?php

declare(strict_types=1);

namespace App\Dto;

use Attribute;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * The rules of a new password: long enough, hard enough to guess, and not among the passwords leaked
 * by data breaches (checked with Have I Been Pwned, which only ever receives the first characters of its hash).
 */
#[Attribute(Attribute::TARGET_PROPERTY | Attribute::TARGET_PARAMETER)]
final class Password extends Assert\Compound
{
    public const int MIN_LENGTH = 12;

    /** Argon2 hashes any length, but a megabyte of password would cost time: 4096 bytes is the usual cap. */
    public const int MAX_LENGTH = 4096;

    protected function getConstraints(array $options): array
    {
        return [
            new Assert\NotBlank(),
            new Assert\Length(min: self::MIN_LENGTH, max: self::MAX_LENGTH),
            new Assert\PasswordStrength(minScore: Assert\PasswordStrength::STRENGTH_MEDIUM),
            new Assert\NotCompromisedPassword(skipOnError: true),
        ];
    }
}
