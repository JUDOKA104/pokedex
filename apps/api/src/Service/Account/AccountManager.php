<?php

declare(strict_types=1);

namespace App\Service\Account;

use App\Dto\EmailChange;
use App\Dto\PasswordChange;
use App\Dto\Registration;
use App\Entity\User;
use App\Http\ApiException;
use App\Repository\UserRepository;
use App\Security\RememberedBrowsers;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use SensitiveParameter;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

/**
 * Creates, changes and deletes accounts. What needs the password is limited by account,
 * and account creation by IP address, so that neither can be tried in a loop.
 */
final readonly class AccountManager
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private UserRepository $users,
        private UserPasswordHasherInterface $hasher,
        #[Target('account')]
        private RateLimiterFactoryInterface $accountLimiter,
        #[Target('registration')]
        private RateLimiterFactoryInterface $registrationLimiter,
        private RememberedBrowsers $rememberedBrowsers,
        private RequestStack $requests,
    ) {
    }

    /**
     * The attempt was counted before (RegistrationLimitListener): its content was checked after.
     */
    public function register(Registration $registration): User
    {
        $this->assertEmailIsFree($registration->email);

        $user = new User($registration->email, '', $registration->locale);
        $user->changePassword($this->hasher->hashPassword($user, $registration->password));
        $this->save($user);

        return $user;
    }

    /**
     * The remembered browsers of the account are signed out (they are kept under the former email). Like an
     * account created, a new address tells whether it already has an account: both are counted by IP address,
     * under the same limit, so that accounts made for the purpose do not multiply the questions.
     */
    public function changeEmail(User $user, EmailChange $change): void
    {
        $this->confirmPassword($user, $change->password);
        if (User::normalizeEmail($change->email) === $user->email) {
            return;
        }
        self::consume($this->registrationLimiter, (string) $this->requests->getMainRequest()?->getClientIp());
        $this->assertEmailIsFree($change->email);
        $formerEmail = $user->email;
        $user->changeEmail($change->email);
        $this->save($user);
        $this->rememberedBrowsers->forget($formerEmail);
    }

    /**
     * The remembered browsers of the account are signed out: whoever knew the former password is too.
     */
    public function changePassword(User $user, PasswordChange $change): void
    {
        $this->confirmPassword($user, $change->currentPassword);
        $user->changePassword($this->hasher->hashPassword($user, $change->newPassword));
        $this->entityManager->flush();
        $this->rememberedBrowsers->forget($user->email);
    }

    /**
     * Ends every session and remembered browser of the account, this one included.
     */
    public function signOutEverywhere(User $user): void
    {
        $user->signOutEverywhere();
        $this->entityManager->flush();
        $this->rememberedBrowsers->forget($user->email);
    }

    /**
     * Deletes the account and, with it, its teams and its remembered browsers.
     */
    public function delete(User $user, string $password): void
    {
        $this->confirmPassword($user, $password);
        $this->rememberedBrowsers->forget($user->email);
        $this->entityManager->remove($user);
        $this->entityManager->flush();
    }

    /**
     * Counted by account, right or wrong: the password cannot be tried in a loop from a session.
     */
    public function confirmPassword(User $user, #[SensitiveParameter] string $password): void
    {
        self::consume($this->accountLimiter, (string) $user->id);
        if (!$this->hasher->isPasswordValid($user, $password)) {
            throw new ApiException(403, 'wrong_password', 'The password is wrong.');
        }
    }

    private function assertEmailIsFree(string $email): void
    {
        if (null !== $this->users->findOneBy(['email' => User::normalizeEmail($email)])) {
            throw self::emailTaken();
        }
    }

    /**
     * Two requests with the same new address at once both pass the check: the unique index decides.
     */
    private function save(User $user): void
    {
        $this->entityManager->persist($user);
        try {
            $this->entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            throw self::emailTaken();
        }
    }

    private static function emailTaken(): ApiException
    {
        return new ApiException(409, 'email_taken', 'An account already uses this email.');
    }

    private static function consume(RateLimiterFactoryInterface $limiter, string $key): void
    {
        $limit = $limiter->create($key)->consume();
        if (!$limit->isAccepted()) {
            throw ApiException::tooManyRequests($limit->getRetryAfter());
        }
    }
}
