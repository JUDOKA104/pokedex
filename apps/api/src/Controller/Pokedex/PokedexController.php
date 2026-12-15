<?php

declare(strict_types=1);

namespace App\Controller\Pokedex;

use App\Enum\Locale;
use App\Http\DatasetCache;
use App\Query\PokedexQuery;
use App\Query\PokemonQuery;
use LogicException;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\EnumRequirement;

/**
 * The Pokédex, read-only and public: the index of every form, and the page of each one.
 */
final readonly class PokedexController
{
    /** The largest identifier PostgreSQL stores in a smallint. */
    private const int MAX_ID = 32767;

    public function __construct(
        private DatasetCache $cache,
        private PokedexQuery $pokedex,
        private PokemonQuery $pokemon,
    ) {
    }

    #[Route('/pokedex', name: 'pokedex_index', methods: ['GET'])]
    public function index(Request $request): Response
    {
        return $this->cache->respond($request, 'pokedex', $this->pokedex->json(...)) ?? throw new LogicException('The index always exists.');
    }

    #[Route(
        '/{locale}/pokemon/{id}',
        name: 'pokedex_pokemon',
        requirements: ['locale' => new EnumRequirement(Locale::class), 'id' => '[1-9]\d{0,4}'],
        methods: ['GET'],
    )]
    public function pokemon(Request $request, Locale $locale, int $id): Response
    {
        $json = static fn (): ?string => null;
        if ($id <= self::MAX_ID) {
            $json = fn (): ?string => $this->pokemon->json($id, $locale);
        }

        return $this->cache->respond($request, 'pokedex', $json) ?? throw new NotFoundHttpException(\sprintf('No Pokémon has the identifier %d.', $id));
    }
}
