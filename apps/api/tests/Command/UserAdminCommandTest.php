<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Entity\User;
use App\Enum\Locale;
use App\Repository\UserRepository;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * app:user:admin, the only way to name an administrator.
 */
final class UserAdminCommandTest extends KernelTestCase
{
    public function testGivesTheRoleThenTakesItBack(): void
    {
        $entityManager = self::getContainer()->get(EntityManagerInterface::class);
        $user = new User('sacha@example.com', 'hash', Locale::French);
        $entityManager->persist($user);
        $entityManager->flush();
        $command = new CommandTester(new Application(self::$kernel ?? self::bootKernel())->find('app:user:admin'));

        $command->execute(['email' => 'SACHA@example.com']);
        $command->assertCommandIsSuccessful();
        self::assertTrue($this->reload()->isAdmin());
        self::assertSame(1, $this->reload()->sessionVersion, 'its sessions end, to take the new role');

        $command->execute(['email' => 'sacha@example.com', '--revoke' => true]);
        self::assertFalse($this->reload()->isAdmin());

        self::assertSame(Command::FAILURE, $command->execute(['email' => 'nobody@example.com']));
        self::assertSame(
            [['console', 'revoke_admin', 'sacha@example.com'], ['console', 'grant_admin', 'sacha@example.com']],
            self::getContainer()->get(Connection::class)->fetchAllNumeric('SELECT admin, kind, target FROM admin_action ORDER BY id DESC'),
            'the journal keeps both',
        );
    }

    private function reload(): User
    {
        self::getContainer()->get(EntityManagerInterface::class)->clear();
        $user = self::getContainer()->get(UserRepository::class)->findOneBy(['email' => 'sacha@example.com']);
        self::assertInstanceOf(User::class, $user);

        return $user;
    }
}
