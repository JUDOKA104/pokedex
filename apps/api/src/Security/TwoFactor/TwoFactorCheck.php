<?php

declare(strict_types=1);

namespace App\Security\TwoFactor;

use App\Entity\User;
use App\Service\Account\TwoFactorManager;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Exception\JsonException;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authenticator\Passport\Credentials\PasswordCredentials;
use Symfony\Component\Security\Http\Event\CheckPassportEvent;

/**
 * Signing in with a password asks for the second factor, once the password is known to be right (the
 * check of the password listens before, with priority 0). The code comes with the email and password:
 * {"email": "…", "password": "…", "code": "123456"}. A wrong code counts as a failed attempt for the
 * limit of the firewall (security.yaml, login_throttling), by address, and for the limit two_factor, by
 * account: ten an hour, wherever they come from. "Remember me" and the sign-in that follows the creation of
 * an account carry no password: they are not asked.
 */
#[AsEventListener(priority: -16)]
final readonly class TwoFactorCheck
{
    public function __construct(
        private RequestStack $requests,
        private TwoFactorManager $twoFactor,
        #[Target('two_factor')]
        private RateLimiterFactoryInterface $codeLimiter,
    ) {
    }

    public function __invoke(CheckPassportEvent $event): void
    {
        $passport = $event->getPassport();
        if (!$passport->hasBadge(PasswordCredentials::class)) {
            return;
        }
        $user = $passport->getUser();
        if (!$user instanceof User || !$user->hasTwoFactor()) {
            return;
        }

        $code = $this->code();
        if (null === $code) {
            throw new TwoFactorRequired();
        }
        $limiter = $this->codeLimiter->create((string) $user->id);
        if (0 === $limiter->consume(0)->getRemainingTokens()) {
            throw new TooManyLoginAttemptsAuthenticationException();
        }
        if (!$this->twoFactor->verify($user, $code)) {
            $limiter->consume();

            throw new InvalidTwoFactorCode();
        }
    }

    private function code(): ?string
    {
        try {
            $code = $this->requests->getMainRequest()?->toArray()['code'] ?? null;
        } catch (JsonException) {
            return null;
        }

        // A number, as a client other than the site may send it: 012345 arrives as 12345.
        if (\is_int($code) && $code >= 0 && $code < 1_000_000) {
            return str_pad((string) $code, 6, '0', \STR_PAD_LEFT);
        }

        return \is_string($code) && '' !== trim($code) && \strlen($code) <= 32 ? $code : null;
    }
}
