<?php

declare(strict_types=1);

namespace App\Dto;

use App\Entity\Team;
use App\Validator\TeamMembers;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * POST /api/teams and PUT /api/teams/{id}: a name, and the identifiers of the Pokémon in order.
 */
final readonly class TeamInput
{
    /**
     * @param list<int> $members
     */
    public function __construct(
        #[Assert\NotBlank(normalizer: 'trim')]
        #[Assert\Length(max: Team::MAX_NAME_LENGTH, normalizer: 'trim')]
        // No control characters, nor the ones that turn text around (U+202E…): a shared name could hide its real text.
        #[Assert\Regex(pattern: '/^[^\p{Cc}\x{200E}\x{200F}\x{202A}-\x{202E}\x{2066}-\x{2069}]*$/u', message: 'The name cannot hold control characters.')]
        public string $name,
        // One check after the other, each only once the one before passed: a list of a million identifiers is
        // refused by its count, without a million checks nor a million errors in the answer.
        #[Assert\Sequentially([
            new Assert\Count(min: 1, max: Team::MAX_MEMBERS),
            // The identifiers PostgreSQL stores (smallint): a larger one is invalid, not a crash of the API.
            // A list ([6, 9]), not an object ({"a": 6}) that PHP would take for one.
            new Assert\Type('list'),
            new Assert\All([new Assert\Type('int'), new Assert\Range(min: 1, max: 32767)]),
            new TeamMembers(),
        ])]
        public array $members,
    ) {
    }

    /**
     * The name as saved, without the spaces around it.
     */
    public function trimmedName(): string
    {
        return trim($this->name);
    }
}
