<?php

declare(strict_types=1);

namespace App\Service\Import;

/**
 * Follows the steps of an import, such as a progress bar in the console.
 */
interface ImportProgress
{
    public function start(string $step, int $total): void;

    public function advance(): void;

    public function finish(): void;
}
