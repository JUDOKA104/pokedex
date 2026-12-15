<?php

declare(strict_types=1);

namespace App\Service\Account;

use App\Dto\EmailChange;
use App\Dto\PasswordChange;
use App\Dto\Registration;
use App\Entity\User;
use App\Http\ApiException;
use App\Repository\UserRepository;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Target;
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
        #[Target('registration')]
        private RateLimiterFactoryInterface $registrationLimiter,
        #[Target('account')]
        private RateLimiterFactoryInterface $accountLimiter,
    ) {
    }

    public function register(Registration $registration, string $clientIp): User
    {
        self::consume($this->registrationLimiter, $clientIp);
        $this->assertEmailIsFree($registration->email);

        $user = new User($registration->email, '', $registration->locale);
        $user->changePassword($this->hasher->hashPassword($user, $registration->password));
        $this->save($user);

        return $user;
    }

    public function changeEmail(User $user, EmailChange $change): void
    {
        $this->confirmPassword($user, $change->password);
        if (User::normalizeEmail($change->email) === $user->email) {
            return;
        }
        $this->assertEmailIsFree($change->email);
        $user->changeEmail($change->email);
        $this->save($user);
    }

    public function changePassword(User $user, PasswordChange $change): void
    {
        $this->confirmPassword($user, $change->currentPassword);
        $user->changePassword($this->hasher->hashPassword($user, $change->newPassword));
        $this->entityManager->flush();
    }

    /**
     * Deletes the account and, with it, its teams.
     */
    public function delete(User $user, string $password): void
    {
        $this->confirmPassword($user, $password);
        $this->entityManager->remove($user);
        $this->entityManager->flush();
    }

    private function confirmPassword(User $user, string $password): void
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
