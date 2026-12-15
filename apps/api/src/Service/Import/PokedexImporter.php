<?php

declare(strict_types=1);

namespace App\Service\Import;

/**
 * Copies the Pokédex from PokéAPI into the database: species from number 1, with their forms, types,
 * abilities, moves, evolutions, images and cries. Running it again updates the rows in place.
 */
final readonly class PokedexImporter
{
    public function __construct(
        private PokedexReader $reader,
        private PokedexWriter $writer,
    ) {
    }

    /**
     * @param int|null $limit the number of species to import, from number 1; all of them when null
     */
    public function import(?int $limit = null, ImportProgress $progress = new SilentProgress()): ImportReport
    {
        return $this->writer->write($this->reader->read($limit, $progress), $progress);
    }
}
