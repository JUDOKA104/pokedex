<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Core\Authentication\Token\RememberMeToken;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Http\Event\LoginSuccessEvent;
use Symfony\Component\Security\Http\RememberMe\RememberMeDetails;
use Symfony\Component\Security\Http\RememberMe\ResponseListener;

/**
 * A "remember me" cookie opens a session, which would outlive the cookie: deleting the row of the browser (sign-out,
 * copy detected, new password) would leave whoever used a copy signed in for a week. The session keeps the series
 * that opened it, and ends as soon as the browser is no longer remembered.
 */
final readonly class RememberedSessionListener
{
    private const string SERIES = '_remembered_series';

    public function __construct(
        private RememberedBrowsers $browsers,
        private HashedRememberMeTokens $tokens,
        #[Autowire(param: 'app.remember_me_cookie')]
        private string $cookieName,
    ) {
    }

    /**
     * A session opened by the cookie keeps its series; one opened by the password (sign-in, new password) does not.
     */
    #[AsEventListener]
    public function onLoginSuccess(LoginSuccessEvent $event): void
    {
        $request = $event->getRequest();
        if (!$request->hasSession()) {
            return;
        }
        $session = $request->getSession();
        $session->remove(self::SERIES);

        $cookie = $request->cookies->get($this->cookieName);
        if (!$event->getAuthenticatedToken() instanceof RememberMeToken || !\is_string($cookie)) {
            return;
        }
        try {
            [$series] = explode(':', RememberMeDetails::fromRawCookie($cookie)->getValue(), 2);
        } catch (AuthenticationException) {
            return;
        }
        $session->set(self::SERIES, HashedRememberMeTokens::fingerprint($series));
    }

    /**
     * Before the firewall reads the session (priority 8): a session whose browser is forgotten is no longer signed in.
     */
    #[AsEventListener(event: KernelEvents::REQUEST, priority: 9)]
    public function onRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest() || !$request->hasPreviousSession()) {
            return;
        }

        $series = $request->getSession()->get(self::SERIES);
        if (\is_string($series) && !$this->browsers->isRemembered($series)) {
            $request->getSession()->invalidate();
        }
    }

    /**
     * Before Symfony adds the new cookie to the answer (priority 0): not when another request changed it first.
     */
    #[AsEventListener(event: KernelEvents::RESPONSE, priority: 8)]
    public function onResponse(ResponseEvent $event): void
    {
        if ($event->isMainRequest() && $this->tokens->lostRotation()) {
            $event->getRequest()->attributes->remove(ResponseListener::COOKIE_ATTR_NAME);
        }
    }
}
