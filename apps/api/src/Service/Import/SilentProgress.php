<?php

declare(strict_types=1);

namespace App\Service\Import;

/**
 * Follows nothing: for an import that nobody watches.
 */
final class SilentProgress implements ImportProgress
{
    public function start(string $step, int $total): void
    {
    }

    public function advance(): void
    {
    }

    public function finish(): void
    {
    }
}
