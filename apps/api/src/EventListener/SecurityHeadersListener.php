<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * The security headers of every answer of the API, errors included.
 *
 * The API only sends JSON: its policy (CSP) lets the browser run, load or frame nothing from it. A JSON
 * opened as a page, or a value of the API taken for HTML by mistake, then cannot become a script (XSS).
 * No other site can show it in a frame (clickjacking), nor read it from a script or an image tag.
 */
#[AsEventListener(KernelEvents::RESPONSE, priority: -256)]
final readonly class SecurityHeadersListener
{
    private const array HEADERS = [
        'Content-Security-Policy' => "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        // The type given is the type: a browser never guesses HTML or a script in a JSON answer.
        'X-Content-Type-Options' => 'nosniff',
        // For the browsers that ignore frame-ancestors.
        'X-Frame-Options' => 'DENY',
        'Referrer-Policy' => 'same-origin',
        'Cross-Origin-Opener-Policy' => 'same-origin',
        'Cross-Origin-Resource-Policy' => 'same-origin',
        'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    ];

    public function __invoke(ResponseEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $headers = $event->getResponse()->headers;
        foreach (self::HEADERS as $name => $value) {
            $headers->set($name, $value);
        }

        // Over HTTPS (production), the browser refuses plain HTTP for two years: no downgrade on a public Wi-Fi.
        if ($event->getRequest()->isSecure()) {
            $headers->set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
        }
    }
}
