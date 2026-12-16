<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\AdminAction;
use App\Entity\User;
use App\Enum\AdminActionKind;
use App\Repository\UserRepository;
use App\Security\RememberedBrowsers;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Attribute\Option;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:user:admin',
    description: 'Gives an account the administration, or takes it back',
    help: <<<'HELP'
        The only way to name an administrator: no page of the site can. Every session of the account ends,
        and its remembered browsers too: it signs in again, with its new roles. The journal of the
        administration keeps the change.

          <info>php %command.full_name% sacha@example.com</info>
          <info>php %command.full_name% sacha@example.com --revoke</info>

        With the production image (compose.yaml), through its entrypoint, which connects to the database:

          <info>docker compose run --rm app console app:user:admin sacha@example.com</info>
        HELP,
)]
final readonly class UserAdminCommand
{
    public function __construct(
        private UserRepository $users,
        private EntityManagerInterface $entityManager,
        private RememberedBrowsers $rememberedBrowsers,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('The email of the account')]
        string $email,
        #[Option('Take the administration back')]
        bool $revoke = false,
    ): int {
        $user = $this->users->findOneBy(['email' => User::normalizeEmail($email)]);
        if (!$user instanceof User) {
            $io->error(\sprintf('No account uses %s.', $email));

            return Command::FAILURE;
        }

        $revoke ? $user->revokeAdmin() : $user->grantAdmin();
        // Its sessions end: they keep the roles they started with.
        $user->signOutEverywhere();
        $this->entityManager->persist(new AdminAction(null, AdminAction::CONSOLE, $revoke ? AdminActionKind::RevokeAdmin : AdminActionKind::GrantAdmin, $user->email));
        $this->entityManager->flush();
        $this->rememberedBrowsers->forget($user->email);
        $io->success(\sprintf($revoke ? '%s is no longer an administrator.' : '%s is an administrator: sign in again to see the administration.', $user->email));

        return Command::SUCCESS;
    }
}
