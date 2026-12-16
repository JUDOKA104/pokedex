<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * To anyone but an administrator signed in within the session, the administration does not exist: its
 * addresses answer as an unknown one (404), never 401 or 403, which would tell that the address is right.
 *
 * Runs just after the firewall, which tells who is signed in, and before the controller, which checks
 * the role again (AdminController). Decoded as the router reads it: /api/%61dmin is the administration too.
 */
#[AsEventListener(KernelEvents::REQUEST, priority: 7)]
final readonly class AdminOnlyListener
{
    public function __construct(
        private Security $security,
    ) {
    }

    public function __invoke(RequestEvent $event): void
    {
        if (!$event->isMainRequest() || !self::isAdministration($event->getRequest()->getPathInfo())) {
            return;
        }
        if (!$this->security->isGranted('ROLE_ADMIN') || !$this->security->isGranted('IS_AUTHENTICATED_FULLY')) {
            throw new NotFoundHttpException();
        }
    }

    public static function isAdministration(string $path): bool
    {
        return 1 === preg_match('#^/api/admin(/|$)#', rawurldecode($path));
    }
}
