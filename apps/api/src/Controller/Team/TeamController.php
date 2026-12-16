<?php

declare(strict_types=1);

namespace App\Controller\Team;

use App\Dto\TeamInput;
use App\Entity\User;
use App\Query\TeamQuery;
use App\Service\Team\TeamManager;
use LogicException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Uid\Uuid;

/**
 * The teams of the signed-in account (security.yaml requires one), and the shared teams, public.
 */
final readonly class TeamController
{
    private const array PRIVATE = ['Cache-Control' => 'no-store'];

    public function __construct(
        private TeamManager $manager,
        private TeamQuery $query,
        private UrlGeneratorInterface $urls,
    ) {
    }

    #[Route('/teams', name: 'team_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): Response
    {
        return self::json($this->query->ofOwner($user));
    }

    #[Route('/teams', name: 'team_create', methods: ['POST'])]
    public function create(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] TeamInput $input): Response
    {
        $team = $this->manager->create($user, $input);

        return self::json($this->one($team->id), Response::HTTP_CREATED, [
            'Location' => $this->urls->generate('team_show', ['id' => $team->id]),
        ]);
    }

    #[Route('/teams/{id}', name: 'team_show', methods: ['GET'])]
    public function show(#[CurrentUser] User $user, string $id): Response
    {
        return self::json($this->one($this->manager->find($user, $id)->id));
    }

    #[Route('/teams/{id}', name: 'team_update', methods: ['PUT'])]
    public function update(#[CurrentUser] User $user, string $id, #[MapRequestPayload(acceptFormat: 'json')] TeamInput $input): Response
    {
        $team = $this->manager->find($user, $id);
        $this->manager->update($team, $input);

        return self::json($this->one($team->id));
    }

    #[Route('/teams/{id}', name: 'team_delete', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, string $id): Response
    {
        $this->manager->delete($this->manager->find($user, $id));

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    /**
     * Makes the team visible to anyone with its link. Sharing again keeps the same link.
     */
    #[Route('/teams/{id}/share', name: 'team_share', methods: ['PUT'])]
    public function share(#[CurrentUser] User $user, string $id): JsonResponse
    {
        return new JsonResponse(['shareToken' => $this->manager->share($this->manager->find($user, $id))], headers: self::PRIVATE);
    }

    /**
     * Makes the team private again: the old link stops working.
     */
    #[Route('/teams/{id}/share', name: 'team_unshare', methods: ['DELETE'])]
    public function unshare(#[CurrentUser] User $user, string $id): Response
    {
        $this->manager->unshare($this->manager->find($user, $id));

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/shared-teams/{token}', name: 'team_shared', requirements: ['token' => '[\w-]{22}'], methods: ['GET'])]
    public function shared(string $token): Response
    {
        $json = $this->query->shared($token) ?? throw new NotFoundHttpException('No team is shared with this link.');

        // Never cached by a proxy: the owner can make it private again at any time.
        return new Response($json, headers: ['Content-Type' => 'application/json', 'Cache-Control' => 'private, no-cache']);
    }

    private function one(Uuid $id): string
    {
        return $this->query->one($id) ?? throw new LogicException('The team was just read.');
    }

    /**
     * @param array<string, string> $headers
     */
    private static function json(string $json, int $status = Response::HTTP_OK, array $headers = []): Response
    {
        return new Response($json, $status, ['Content-Type' => 'application/json', ...self::PRIVATE, ...$headers]);
    }
}
