<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\CookieTheftException;
use Symfony\Component\Security\Http\Event\LoginFailureEvent;
use Symfony\Component\Security\Http\RememberMe\RememberMeDetails;

/**
 * The value of a "remember me" cookie changes as it is used. An older value that comes back means two browsers
 * hold the cookie: its owner, and someone who copied it. Symfony refuses that one; every remembered browser of
 * the account is then signed out too, the copy included, until its owner signs in again with the password.
 *
 * Runs before Symfony clears the cookie (RememberMeListener), which deletes the row that names the account.
 */
#[AsEventListener(priority: 8)]
final readonly class RememberMeTheftListener
{
    public function __construct(
        private RememberedBrowsers $browsers,
        #[Autowire(param: 'app.remember_me_cookie')]
        private string $cookieName,
    ) {
    }

    public function __invoke(LoginFailureEvent $event): void
    {
        $cookie = $event->getRequest()->cookies->get($this->cookieName);
        if (!$event->getException() instanceof CookieTheftException || !\is_string($cookie)) {
            return;
        }

        try {
            [$series] = explode(':', RememberMeDetails::fromRawCookie($cookie)->getValue(), 2);
        } catch (AuthenticationException) {
            return;
        }
        // The account comes from the row, not from the cookie, which anyone can write.
        $email = $this->browsers->accountOf($series);
        if (null !== $email) {
            $this->browsers->forget($email);
        }
    }
}
