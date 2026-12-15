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
        public string $name,
        #[Assert\Count(min: 1, max: Team::MAX_MEMBERS)]
        #[Assert\All([new Assert\Type('int'), new Assert\Positive()])]
        #[TeamMembers]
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
