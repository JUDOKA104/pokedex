<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Http\Problem;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Protects the API against cross-site request forgery (CSRF): a write must come from the site itself.
 *
 * Browsers say where a request comes from: Sec-Fetch-Site, or Origin for older ones. A request without
 * either does not come from a browser, and carries no cookie of the visitor it could abuse. A write must also
 * send JSON, which another site cannot send without the browser asking the API first (CORS), and being refused.
 * With the SameSite cookies, that makes three locks.
 *
 * Runs before the firewall: a forged sign-in attempt is refused too. It guards every write, whatever its
 * address: the router decodes it (/%61pi/ is /api/), a test of the address as written would let one through.
 * The pages only answer GET and HEAD.
 */
#[AsEventListener(KernelEvents::REQUEST, priority: 16)]
final readonly class SameOriginListener
{
    private const array SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest() || \in_array($request->getMethod(), self::SAFE_METHODS, true)) {
            return;
        }

        $site = $request->headers->get('Sec-Fetch-Site');
        $origin = $request->headers->get('Origin');
        $crossSite = null !== $site
            ? !\in_array($site, ['same-origin', 'none'], true)
            : null !== $origin && $origin !== $request->getSchemeAndHttpHost();
        if ($crossSite) {
            $event->setResponse(Problem::response(403, 'cross_site_request', 'Writes are only accepted from the site itself.'));

            return;
        }

        // A form of another site sends form data, with its content type: even an empty one is refused.
        $format = $request->getContentTypeFormat();
        if ('json' !== $format && (null !== $format || '' !== $request->getContent())) {
            $event->setResponse(Problem::response(415, 'unsupported_media_type', 'Send JSON, with "Content-Type: application/json".'));
        }
    }
}
