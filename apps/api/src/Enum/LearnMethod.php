<?php

declare(strict_types=1);

namespace App\Enum;

/**
 * How a Pokémon learns a move.
 */
enum LearnMethod: string
{
    case LevelUp = 'level-up';
    /** Technical machine (CT). */
    case Machine = 'machine';
    case Egg = 'egg';
    case Tutor = 'tutor';
    /** Rare methods: form change, training, special events… */
    case Other = 'other';

    /**
     * @param string $slug a PokéAPI move learn method, such as "level-up"
     */
    public static function fromSlug(string $slug): self
    {
        return self::tryFrom($slug) ?? self::Other;
    }
}
