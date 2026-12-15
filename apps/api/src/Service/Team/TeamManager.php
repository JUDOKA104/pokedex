<?php

declare(strict_types=1);

namespace App\Service\Team;

use App\Dto\TeamInput;
use App\Entity\Team;
use App\Entity\User;
use App\Http\ApiException;
use App\Repository\TeamRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Saves the teams of an account. The rules of a team (six Pokémon at most, each species once) are checked
 * before (TeamInput) and held by the database (team_member).
 */
final readonly class TeamManager
{
    /** Teams per account: plenty for a player, a bound for a script. */
    public const int MAX_TEAMS = 100;

    public function __construct(
        private EntityManagerInterface $entityManager,
        private TeamRepository $teams,
        #[Target('teams')]
        private RateLimiterFactoryInterface $teamsLimiter,
    ) {
    }

    public function create(User $owner, TeamInput $input): Team
    {
        $this->consume($owner);
        if ($this->teams->count(['owner' => $owner]) >= self::MAX_TEAMS) {
            throw new ApiException(409, 'team_limit', \sprintf('An account holds %d teams at most.', self::MAX_TEAMS));
        }

        $team = new Team($owner, $input->trimmedName());
        $this->entityManager->wrapInTransaction(function () use ($team, $input): void {
            $this->entityManager->persist($team);
            $this->entityManager->flush();
            $this->replaceMembers($team, $input->members);
        });

        return $team;
    }

    public function update(Team $team, TeamInput $input): void
    {
        $this->consume($team->owner);
        $this->entityManager->wrapInTransaction(function () use ($team, $input): void {
            $team->rename($input->trimmedName());
            $this->entityManager->flush();
            $this->replaceMembers($team, $input->members);
        });
    }

    public function delete(Team $team): void
    {
        $this->entityManager->remove($team);
        $this->entityManager->flush();
    }

    public function share(Team $team): string
    {
        $token = $team->share();
        $this->entityManager->flush();

        return $token;
    }

    public function unshare(Team $team): void
    {
        $team->unshare();
        $this->entityManager->flush();
    }

    /**
     * The team of this account with this identifier. Another account's team does not exist, as far as
     * this one can tell: 404, never 403, which would confirm that it does.
     */
    public function find(User $owner, string $id): Team
    {
        $team = Uuid::isValid($id) ? $this->teams->find(Uuid::fromString($id)) : null;

        return null !== $team && $team->owner === $owner
            ? $team
            : throw new ApiException(404, 'not_found', 'No team of this account has this identifier.');
    }

    /**
     * Rewrites the members in one statement, with the species of each Pokémon.
     *
     * @param list<int> $pokemonIds in order
     */
    private function replaceMembers(Team $team, array $pokemonIds): void
    {
        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('DELETE FROM team_member WHERE team_id = ?', [$team->id->toRfc4122()]);
        $connection->executeStatement(
            <<<'SQL'
                INSERT INTO team_member (team_id, position, pokemon_id, species_id)
                SELECT ?, m.position, p.id, p.species_id
                FROM unnest(?::smallint[]) WITH ORDINALITY AS m (pokemon_id, position)
                JOIN pokemon p ON p.id = m.pokemon_id
                SQL,
            [$team->id->toRfc4122(), '{'.implode(',', $pokemonIds).'}'],
        );
    }

    private function consume(User $owner): void
    {
        $limit = $this->teamsLimiter->create((string) $owner->id)->consume();
        if (!$limit->isAccepted()) {
            throw ApiException::tooManyRequests($limit->getRetryAfter());
        }
    }
}
