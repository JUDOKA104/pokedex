<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * The security headers of every answer of Symfony, errors included. Apache only sets those of the files it
 * serves itself (docker/prod/apache.conf): what Symfony answers is decided here, from the route it matched,
 * not from the address as written, which an encoding (/%61pi/) would disguise.
 *
 * The API only sends JSON: its policy (CSP) lets the browser run, load or frame nothing from it. A JSON
 * opened as a page, or a value of the API taken for HTML by mistake, then cannot become a script (XSS).
 * The pages of the web app may load their own scripts and styles, and nothing from another site.
 */
#[AsEventListener(KernelEvents::RESPONSE, priority: -256)]
final readonly class SecurityHeadersListener
{
    /** Same policy as `vite preview` (apps/web/vite.config.ts) and the files served by Apache. */
    private const string PAGE_POLICY = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://raw.githubusercontent.com; media-src 'self' https://raw.githubusercontent.com; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

    private const string API_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

    private const array HEADERS = [
        // The type given is the type: a browser never guesses HTML or a script in an answer.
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

        $request = $event->getRequest();
        $headers = $event->getResponse()->headers;
        $route = $request->attributes->get('_route');
        // The routes of src/Controller/Page; anything else, an unknown address included, is the API.
        $page = \is_string($route) && str_starts_with($route, 'page');

        $headers->set('Content-Security-Policy', $page ? self::PAGE_POLICY : self::API_POLICY);
        foreach (self::HEADERS as $name => $value) {
            $headers->set($name, $value);
        }
        // Data, not pages: no search engine lists an answer of the API, whatever links to it.
        if (!$page) {
            $headers->set('X-Robots-Tag', 'noindex');
        }

        // Over HTTPS (production), the browser refuses plain HTTP for two years: no downgrade on a public Wi-Fi.
        if ($request->isSecure()) {
            $headers->set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
        }
    }
}
