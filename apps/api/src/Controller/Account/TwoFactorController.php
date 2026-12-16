<?php

declare(strict_types=1);

namespace App\Controller\Account;

use App\Dto\PasswordConfirmation;
use App\Dto\TwoFactorCode;
use App\Dto\TwoFactorConfirmation;
use App\Entity\User;
use App\Service\Account\TwoFactorManager;
use App\View\AccountView;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Two-factor sign-in of the signed-in account: set up (POST), turned on (PUT), new backup codes, turned off.
 * The answers hold secrets: never kept by a browser or a proxy.
 */
#[Route('/account/two-factor', name: 'account_two_factor_')]
final readonly class TwoFactorController
{
    private const array PRIVATE = ['Cache-Control' => 'no-store'];

    public function __construct(
        private TwoFactorManager $twoFactor,
        private Security $security,
    ) {
    }

    /**
     * A new secret for the app, to confirm with a first code: {"secret": "…", "uri": "otpauth://…"}.
     */
    #[Route('', name: 'set_up', methods: ['POST'])]
    public function setUp(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] PasswordConfirmation $confirmation): JsonResponse
    {
        return new JsonResponse($this->twoFactor->setUp($user, $confirmation->password), headers: self::PRIVATE);
    }

    /**
     * Turns it on, and signs out the other browsers; this one is signed in again, as after a new password.
     */
    #[Route('', name: 'enable', methods: ['PUT'])]
    public function enable(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] TwoFactorCode $code): JsonResponse
    {
        $backupCodes = $this->twoFactor->enable($user, $code->code);
        $this->security->login($user, 'json_login', 'api');

        return new JsonResponse(['account' => AccountView::of($user), 'backupCodes' => $backupCodes], headers: self::PRIVATE);
    }

    /**
     * The password and a code, in a session signed in with them: a browser only remembered signs in again.
     */
    #[Route('/backup-codes', name: 'backup_codes', methods: ['POST'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function replaceBackupCodes(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] TwoFactorConfirmation $confirmation): JsonResponse
    {
        $backupCodes = $this->twoFactor->replaceBackupCodes($user, $confirmation->password, $confirmation->code);

        return new JsonResponse(['account' => AccountView::of($user), 'backupCodes' => $backupCodes], headers: self::PRIVATE);
    }

    /**
     * The password and a code, in a session signed in with them. The other browsers are signed out; this one
     * is signed in again, as after a new password.
     */
    #[Route('', name: 'disable', methods: ['DELETE'])]
    #[IsGranted('IS_AUTHENTICATED_FULLY')]
    public function disable(#[CurrentUser] User $user, #[MapRequestPayload(acceptFormat: 'json')] TwoFactorConfirmation $confirmation): JsonResponse
    {
        $this->twoFactor->disable($user, $confirmation->password, $confirmation->code);
        $this->security->login($user, 'json_login', 'api');

        return new JsonResponse(AccountView::of($user), headers: self::PRIVATE);
    }
}
