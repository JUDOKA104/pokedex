<?php

declare(strict_types=1);

namespace App\Controller\Account;

use App\Dto\Registration;
use App\Entity\User;
use App\Http\ApiException;
use App\Service\Account\AccountManager;
use App\View\AccountView;
use LogicException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Creating an account, signing in and out, and who is signed in.
 */
#[Route('/auth', name: 'auth_')]
final readonly class AuthController
{
    public function __construct(
        private Security $security,
        private AccountManager $accounts,
    ) {
    }

    /**
     * Creates the account, then signs it in.
     */
    #[Route('/register', name: 'register', methods: ['POST'])]
    public function register(#[MapRequestPayload] Registration $registration, Request $request): JsonResponse
    {
        $user = $this->accounts->register($registration, (string) $request->getClientIp());
        $this->security->login($user, 'json_login', 'api');

        return new JsonResponse(AccountView::of($user), JsonResponse::HTTP_CREATED);
    }

    /**
     * The firewall answers it (security.yaml, json_login): {"email": "…", "password": "…", "remember": true}.
     * It lets through only a request without JSON, which reaches this action.
     */
    #[Route('/login', name: 'login', methods: ['POST'])]
    public function login(): never
    {
        throw new ApiException(400, 'invalid_input', 'Send the email and the password in JSON.');
    }

    /**
     * The firewall answers it (security.yaml, logout).
     */
    #[Route('/logout', name: 'logout', methods: ['POST'])]
    public function logout(): never
    {
        throw new LogicException('The firewall handles the sign-out.');
    }

    /**
     * The signed-in account, or null: lets the web app know without a 401 in the console.
     */
    #[Route('/session', name: 'session', methods: ['GET'])]
    public function session(): JsonResponse
    {
        $user = $this->security->getUser();

        return new JsonResponse(['account' => $user instanceof User ? AccountView::of($user) : null], headers: ['Cache-Control' => 'no-store']);
    }
}
