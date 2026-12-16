<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\User;
use App\Http\Problem;
use App\Security\TwoFactor\InvalidTwoFactorCode;
use App\Security\TwoFactor\TwoFactorRequired;
use App\View\AccountView;
use LogicException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\AccountStatusException;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;
use Symfony\Component\Security\Http\Authentication\AuthenticationSuccessHandlerInterface;
use Symfony\Component\Security\Http\EntryPoint\AuthenticationEntryPointInterface;

/**
 * The answers of the firewall, in JSON: the account after signing in, a problem otherwise.
 * A failed sign-in never says whether the email has an account: what follows a right password only (the
 * second factor, a suspended account) is said once the password was right.
 */
final readonly class JsonAuthenticationHandler implements AuthenticationSuccessHandlerInterface, AuthenticationFailureHandlerInterface, AuthenticationEntryPointInterface
{
    public function onAuthenticationSuccess(Request $request, TokenInterface $token): Response
    {
        $user = $token->getUser();

        return $user instanceof User ? new JsonResponse(AccountView::of($user)) : throw new LogicException('The API signs in accounts only.');
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): Response
    {
        if ($exception instanceof TooManyLoginAttemptsAuthenticationException) {
            return Problem::response(429, 'too_many_attempts', 'Too many failed sign-in attempts: try again later.');
        }
        if ($exception instanceof TwoFactorRequired) {
            return Problem::response(401, 'two_factor_required', $exception->getMessageKey());
        }
        if ($exception instanceof InvalidTwoFactorCode) {
            return Problem::response(401, 'invalid_two_factor_code', $exception->getMessageKey());
        }
        if ($exception instanceof AccountStatusException) {
            return Problem::response(403, 'account_suspended', 'This account is suspended.');
        }

        return Problem::response(401, 'invalid_credentials', 'Wrong email or password.');
    }

    public function start(Request $request, ?AuthenticationException $authException = null): Response
    {
        return Problem::response(401, 'unauthenticated', 'Sign in first.');
    }
}
