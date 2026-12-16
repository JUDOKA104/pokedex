<?php

declare(strict_types=1);

namespace App\Service\Admin;

use App\Entity\AdminAction;
use App\Entity\Team;
use App\Entity\User;
use App\Enum\AdminActionKind;
use App\Http\ApiException;
use App\Repository\TeamRepository;
use App\Repository\UserRepository;
use App\Security\RememberedBrowsers;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Uid\Uuid;

/**
 * What an administrator does to accounts and shared teams, each action written in the journal. Another
 * administrator is out of reach: only the console gives and takes the role (app:user:admin).
 */
final readonly class AdminManager
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private UserRepository $users,
        private TeamRepository $teams,
        private RememberedBrowsers $rememberedBrowsers,
    ) {
    }

    public function account(int $id): User
    {
        $account = $this->users->find($id) ?? throw new ApiException(404, 'not_found', 'No account has this identifier.');
        if ($account->isAdmin()) {
            throw new ApiException(403, 'protected_account', 'An administrator is managed from the console.');
        }

        return $account;
    }

    public function signOut(User $admin, User $account): void
    {
        $account->signOutEverywhere();
        $this->record($admin, AdminActionKind::SignOut, $account->email);
        $this->rememberedBrowsers->forget($account->email);
    }

    /**
     * Signs the account out everywhere too, and hides its shared teams (TeamQuery::shared).
     */
    public function suspend(User $admin, User $account): void
    {
        $account->suspend();
        $this->record($admin, AdminActionKind::Suspend, $account->email);
        $this->rememberedBrowsers->forget($account->email);
    }

    public function reactivate(User $admin, User $account): void
    {
        $account->reactivate();
        $this->record($admin, AdminActionKind::Reactivate, $account->email);
    }

    public function delete(User $admin, User $account): void
    {
        $email = $account->email;
        $this->entityManager->remove($account);
        $this->record($admin, AdminActionKind::Delete, $email);
        $this->rememberedBrowsers->forget($email);
    }

    /**
     * Takes the link of a shared team down: its owner can share it again, with a new link.
     */
    public function unshare(User $admin, string $id): void
    {
        $team = Uuid::isValid($id) ? $this->teams->find(Uuid::fromString($id)) : null;
        if (!$team instanceof Team || null === $team->shareToken) {
            throw new ApiException(404, 'not_found', 'No shared team has this identifier.');
        }
        // An administrator never acts on another: their teams included.
        if ($team->owner->isAdmin()) {
            throw new ApiException(403, 'protected_account', 'An administrator cannot act on another administrator.');
        }
        $team->unshare();
        $this->record($admin, AdminActionKind::Unshare, $team->owner->email, $team->name);
    }

    private function record(User $admin, AdminActionKind $kind, string $target, ?string $detail = null): void
    {
        $this->entityManager->persist(new AdminAction($admin->id, $admin->email, $kind, $target, $detail));
        $this->entityManager->flush();
    }
}
