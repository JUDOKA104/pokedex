<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\Security\Http\Event\LoginSuccessEvent;

/**
 * Notes when each account last signed in, with its password or its "remember me" cookie: the administration
 * counts the accounts still in use.
 */
#[AsEventListener]
final readonly class SignInListener
{
    public function __construct(
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function __invoke(LoginSuccessEvent $event): void
    {
        $user = $event->getUser();
        if ($user instanceof User && null !== $user->id) {
            $user->signedIn();
            $this->entityManager->flush();
        }
    }
}
