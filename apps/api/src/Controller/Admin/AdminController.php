<?php

declare(strict_types=1);

namespace App\Controller\Admin;

use App\Entity\User;
use App\Query\AdminQuery;
use App\Service\Admin\AdminManager;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapQueryParameter;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * The administration: figures, accounts, shared teams and the journal of what administrators did.
 * security.yaml requires ROLE_ADMIN, given from the console only (app:user:admin).
 */
// On top of ROLE_ADMIN (security.yaml): signed in with the password (and the code) in this session, not
// by a remembered browser, whose cookie lives thirty days.
#[IsGranted('ROLE_ADMIN')]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
#[Route('/admin', name: 'admin_')]
final readonly class AdminController
{
    private const array PRIVATE = ['Content-Type' => 'application/json', 'Cache-Control' => 'no-store'];
    /** An account number PostgreSQL can hold (integer): a larger one is a missing page, not an error. */
    private const string ACCOUNT_ID = '[1-9]\d{0,8}';

    public function __construct(
        private AdminQuery $query,
        private AdminManager $manager,
    ) {
    }

    #[Route('/stats', name: 'stats', methods: ['GET'])]
    public function stats(): Response
    {
        return self::json($this->query->stats());
    }

    #[Route('/accounts', name: 'accounts', methods: ['GET'])]
    public function accounts(
        #[MapQueryParameter(validationFailedStatusCode: 400)]
        string $search = '',
        #[MapQueryParameter(options: ['min_range' => 1, 'max_range' => 100000], validationFailedStatusCode: 400)]
        int $page = 1,
    ): Response {
        // An email is at most 180 characters: a longer search finds nothing more.
        return self::json($this->query->accounts(mb_substr(trim($search), 0, 180), $page));
    }

    /**
     * Ends every session and remembered browser of the account.
     */
    #[Route('/accounts/{id}/sign-out', name: 'account_sign_out', requirements: ['id' => self::ACCOUNT_ID], methods: ['POST'])]
    public function signOut(#[CurrentUser] User $admin, int $id): Response
    {
        $this->manager->signOut($admin, $this->manager->account($id));

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/accounts/{id}/suspension', name: 'account_suspend', requirements: ['id' => self::ACCOUNT_ID], methods: ['PUT'])]
    public function suspend(#[CurrentUser] User $admin, int $id): Response
    {
        $this->manager->suspend($admin, $this->manager->account($id));

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/accounts/{id}/suspension', name: 'account_reactivate', requirements: ['id' => self::ACCOUNT_ID], methods: ['DELETE'])]
    public function reactivate(#[CurrentUser] User $admin, int $id): Response
    {
        $this->manager->reactivate($admin, $this->manager->account($id));

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/accounts/{id}', name: 'account_delete', requirements: ['id' => self::ACCOUNT_ID], methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $admin, int $id): Response
    {
        $this->manager->delete($admin, $this->manager->account($id));

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/shared-teams', name: 'shared_teams', methods: ['GET'])]
    public function sharedTeams(
        #[MapQueryParameter(options: ['min_range' => 1, 'max_range' => 100000], validationFailedStatusCode: 400)]
        int $page = 1,
    ): Response {
        return self::json($this->query->sharedTeams($page));
    }

    #[Route('/shared-teams/{id}', name: 'shared_team_unshare', requirements: ['id' => Requirement::UUID], methods: ['DELETE'])]
    public function unshare(#[CurrentUser] User $admin, string $id): Response
    {
        $this->manager->unshare($admin, $id);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('/journal', name: 'journal', methods: ['GET'])]
    public function journal(
        #[MapQueryParameter(options: ['min_range' => 1, 'max_range' => 100000], validationFailedStatusCode: 400)]
        int $page = 1,
    ): Response {
        return self::json($this->query->journal($page));
    }

    private static function json(string $json): Response
    {
        return new Response($json, headers: self::PRIVATE);
    }
}
