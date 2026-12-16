<?php

declare(strict_types=1);

namespace App\Controller\Account;

use App\Dto\AccountSettings;
use App\Dto\EmailChange;
use App\Dto\PasswordChange;
use App\Dto\PasswordConfirmation;
use App\Entity\User;
use App\Query\TeamQuery;
use App\Service\Account\AccountManager;
use App\View\AccountView;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * The account of the signed-in visitor (security.yaml requires one).
 */
#[Route('/account', name: 'account_')]
final readonly class AccountController
{
    public function __construct(
        private Security $security,
        private AccountManager $accounts,
        private EntityManagerInterface $entityManager,
        private TeamQuery $teams,
    ) {
    }

    #[Route('', name: 'show', methods: ['GET'])]
    public function show(#[CurrentUser] User $user): JsonResponse
    {
        return self::view($user);
    }

    #[Route('', name: 'update', methods: ['PATCH'])]
    public function update(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] AccountSettings $settings): JsonResponse
    {
        $user->changeLocale($settings->locale);
        $this->entityManager->flush();

        return self::view($user);
    }

    /**
     * Signs the account in again: the email is part of the session and of the "remember me" cookie.
     */
    #[Route('/email', name: 'email', methods: ['PUT'])]
    public function changeEmail(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] EmailChange $change): JsonResponse
    {
        $this->accounts->changeEmail($user, $change);
        $this->security->login($user, 'json_login', 'api');

        return self::view($user);
    }

    /**
     * The other browsers of the account are signed out: their session no longer matches the password.
     */
    #[Route('/password', name: 'password', methods: ['PUT'])]
    public function changePassword(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] PasswordChange $change): Response
    {
        $this->accounts->changePassword($user, $change);
        $this->security->login($user, 'json_login', 'api');

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    /**
     * Every session and remembered browser of the account ends, this one included: a lost phone, a
     * computer left signed in somewhere.
     */
    #[Route('/sign-out-everywhere', name: 'sign_out_everywhere', methods: ['POST'])]
    public function signOutEverywhere(#[CurrentUser] User $user): Response
    {
        $this->accounts->signOutEverywhere($user);

        return $this->security->logout(false) ?? new Response(status: Response::HTTP_NO_CONTENT);
    }

    #[Route('', name: 'delete', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] PasswordConfirmation $confirmation): Response
    {
        $this->accounts->delete($user, $confirmation->password);

        return $this->security->logout(false) ?? new Response(status: Response::HTTP_NO_CONTENT);
    }

    /**
     * Everything the site keeps about the account, as a JSON file (right of access, GDPR article 15).
     */
    #[Route('/export', name: 'export', methods: ['GET'])]
    public function export(#[CurrentUser] User $user): Response
    {
        $json = \sprintf('{"account":%s,"teams":%s}', json_encode(AccountView::of($user), \JSON_THROW_ON_ERROR), $this->teams->ofOwner($user));

        return new Response($json, headers: [
            'Content-Type' => 'application/json',
            'Content-Disposition' => 'attachment; filename="pokedex-account.json"',
            'Cache-Control' => 'no-store',
        ]);
    }

    private static function view(User $user): JsonResponse
    {
        return new JsonResponse(AccountView::of($user), headers: ['Cache-Control' => 'no-store']);
    }
}
