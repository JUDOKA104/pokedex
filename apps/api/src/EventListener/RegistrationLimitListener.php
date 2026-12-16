<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Http\ApiException;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ControllerEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

/**
 * Counts an attempt to create an account before its content is checked. The check asks a service on the
 * internet whether the password leaked (Have I Been Pwned): counted after it, invalid attempts would make the
 * server call that service, and hold one of its workers, as often as an attacker likes.
 */
#[AsEventListener(KernelEvents::CONTROLLER)]
final readonly class RegistrationLimitListener
{
    public function __construct(
        #[Target('registration')]
        private RateLimiterFactoryInterface $registrationLimiter,
    ) {
    }

    public function __invoke(ControllerEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest() || 'auth_register' !== $request->attributes->get('_route')) {
            return;
        }

        $limit = $this->registrationLimiter->create((string) $request->getClientIp())->consume();
        if (!$limit->isAccepted()) {
            throw ApiException::tooManyRequests($limit->getRetryAfter());
        }
    }
}
