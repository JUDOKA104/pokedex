<?php

declare(strict_types=1);

namespace App\Service\PokeApi;

use RuntimeException;

/**
 * PokéAPI answered with data that does not have the expected shape.
 */
final class UnexpectedPayload extends RuntimeException
{
}
