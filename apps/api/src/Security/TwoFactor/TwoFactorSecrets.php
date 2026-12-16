<?php

declare(strict_types=1);

namespace App\Security\TwoFactor;

use SensitiveParameter;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use UnexpectedValueException;

/**
 * Encrypts the secrets of the authenticator apps (XSalsa20-Poly1305, libsodium), with a key derived from
 * APP_SECRET: a leak of the database alone gives no code. A new APP_SECRET makes the apps' codes fail: the
 * accounts then sign in with a backup code (BackupCodes needs no APP_SECRET), and set the app up again.
 */
final readonly class TwoFactorSecrets
{
    private string $key;

    public function __construct(
        #[Autowire('%kernel.secret%')]
        #[SensitiveParameter]
        string $appSecret,
    ) {
        $this->key = sodium_crypto_generichash('pokedex two-factor secrets', hash('sha256', $appSecret, true), \SODIUM_CRYPTO_SECRETBOX_KEYBYTES);
    }

    public function encrypt(#[SensitiveParameter] string $secret): string
    {
        $nonce = random_bytes(\SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);

        return base64_encode($nonce.sodium_crypto_secretbox($secret, $nonce, $this->key));
    }

    public function decrypt(string $encrypted): string
    {
        $bytes = base64_decode($encrypted, true);
        $secret = false === $bytes ? false : sodium_crypto_secretbox_open(
            substr($bytes, \SODIUM_CRYPTO_SECRETBOX_NONCEBYTES),
            substr($bytes, 0, \SODIUM_CRYPTO_SECRETBOX_NONCEBYTES),
            $this->key,
        );

        return \is_string($secret) ? $secret : throw new UnexpectedValueException('This secret was not encrypted with this APP_SECRET.');
    }
}
