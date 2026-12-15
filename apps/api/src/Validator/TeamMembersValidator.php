<?php

declare(strict_types=1);

namespace App\Validator;

use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\ConstraintValidator;
use Symfony\Component\Validator\Exception\UnexpectedTypeException;

final class TeamMembersValidator extends ConstraintValidator
{
    public function __construct(
        private readonly Connection $connection,
    ) {
    }

    public function validate(mixed $value, Constraint $constraint): void
    {
        if (!$constraint instanceof TeamMembers) {
            throw new UnexpectedTypeException($constraint, TeamMembers::class);
        }
        $pokemonIds = self::identifiers($value);
        if ([] === $pokemonIds) {
            return;
        }

        $speciesOf = [];
        foreach ($this->connection->fetchAllKeyValue(
            'SELECT id, species_id FROM pokemon WHERE id IN (?)',
            [array_values(array_unique($pokemonIds))],
            [ArrayParameterType::INTEGER],
        ) as $pokemonId => $species) {
            // PostgreSQL gives the integers as such.
            if (\is_int($species)) {
                $speciesOf[$pokemonId] = $species;
            }
        }

        $seen = [];
        foreach ($pokemonIds as $index => $pokemonId) {
            $species = $speciesOf[$pokemonId] ?? null;
            if (null === $species) {
                $this->context->buildViolation('No Pokémon has the identifier {{ id }}.')
                    ->atPath(\sprintf('[%d]', $index))
                    ->setParameter('{{ id }}', (string) $pokemonId)
                    ->setCode(TeamMembers::UNKNOWN_POKEMON_ERROR)
                    ->addViolation();
            } elseif (isset($seen[$species])) {
                $this->context->buildViolation('The team already holds this species.')
                    ->atPath(\sprintf('[%d]', $index))
                    ->setCode(TeamMembers::DUPLICATE_SPECIES_ERROR)
                    ->addViolation();
            }
            $seen[$species ?? 0] = true;
        }
    }

    /**
     * Count, All and Type check the shape: here, only a list of identifiers PostgreSQL can compare.
     *
     * @return list<int> empty when the value is not one
     */
    private static function identifiers(mixed $value): array
    {
        if (!\is_array($value) || !array_is_list($value)) {
            return [];
        }
        $identifiers = [];
        foreach ($value as $id) {
            if (!\is_int($id) || $id < 1 || $id > 32767) {
                return [];
            }
            $identifiers[] = $id;
        }

        return $identifiers;
    }
}
