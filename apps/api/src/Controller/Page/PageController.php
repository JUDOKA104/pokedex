<?php

declare(strict_types=1);

namespace App\Controller\Page;

use App\Page\PageResolver;
use App\Page\PageShell;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * In production, every address of the web app (Apache sends here what is not a file): its page, with the
 * title and the description of the address, and a real 404 status for an address that shows nothing.
 * In development, Vite serves the page instead.
 */
final readonly class PageController
{
    public function __construct(
        private PageResolver $resolver,
        private PageShell $shell,
    ) {
    }

    #[Route('/{path}', name: 'page', requirements: ['path' => '(?!api/).*'], methods: ['GET', 'HEAD'], priority: -100)]
    public function __invoke(Request $request): Response
    {
        $page = $this->resolver->resolve($request->getPathInfo());
        $response = new Response($this->shell->render($page), $page->status, [
            'Content-Type' => 'text/html; charset=UTF-8',
            // Checked again on each visit, like the page Apache serves: a new version shows at once.
            'Cache-Control' => 'no-cache',
        ]);
        // Also said in the page: the header holds for the crawlers that do not read it.
        if (!$page->indexable) {
            $response->headers->set('X-Robots-Tag', 'noindex');
        }

        return $response;
    }
}
