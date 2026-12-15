<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Doctrine\DBAL\Connection;

/**
 * The Pokédex of the tests: Bulbizarre (1), Herbizarre (2), Florizarre (3), and two forms of Florizarre,
 * Mega (10033) and Gigantamax (10195).
 */
final class PokedexApiTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->importPokedex();
    }

    public function testTheIndexListsEveryFormInEveryLanguage(): void
    {
        $index = $this->request('GET', '/api/pokedex');

        self::assertResponseIsSuccessful();
        self::assertResponseHeaderSame('Content-Type', 'application/json');
        self::assertSame(['normal', 'poison', 'grass'], self::pluck(self::at($index, 'types'), 'slug'));
        self::assertSame(['en' => 'Grass', 'fr' => 'Plante'], self::at($index, 'types', 2, 'names'));
        // Grass: half the damage against Poison; 100 % is left out.
        self::assertSame(50, self::at($index, 'efficacy', 'grass', 'poison'));

        self::assertSame(
            [[1, 'default'], [2, 'default'], [3, 'default'], [10033, 'mega'], [10195, 'gigantamax']],
            self::pluck(self::at($index, 'pokemon'), 'id', 'kind'),
        );
        $venusaur = self::at($index, 'pokemon', 2);
        self::assertSame(['en' => 'Venusaur', 'fr' => 'Florizarre'], self::at($venusaur, 'names'));
        self::assertSame([['grass', 'poison'], 1, []], [self::at($venusaur, 'types'), self::at($venusaur, 'generation'), self::at($venusaur, 'tags')]);
        self::assertSame([80, 82, 83, 100, 100, 80], self::at($venusaur, 'stats'));
    }

    public function testThePageOfAPokemonIsInTheLanguageAsked(): void
    {
        $venusaur = $this->request('GET', '/api/fr/pokemon/3');

        self::assertResponseIsSuccessful();
        self::assertSame(['Florizarre', 'Pokémon Graine'], [self::at($venusaur, 'name'), self::at($venusaur, 'genus')]);
        self::assertSame([['Engrais', false], ['Chlorophylle', true]], self::pluck(self::at($venusaur, 'abilities'), 'name', 'hidden'));
        self::assertSame(['default', 'mega', 'gigantamax'], self::pluck(self::at($venusaur, 'forms'), 'kind'));
        self::assertSame([1, 2, 3], self::pluck(self::at($venusaur, 'evolution', 'species'), 'id'));
        self::assertSame([[1, 2, 16], [2, 3, 32]], self::pluck(self::at($venusaur, 'evolution', 'links'), 'from', 'to', 'minLevel'));
        self::assertSame('scarlet-violet', self::at($venusaur, 'moves', 'game'));
        self::assertCount(3, (array) self::at($venusaur, 'moves', 'list'));
        self::assertSame(['id' => 2, 'slug' => 'ivysaur', 'name' => 'Herbizarre'], self::at($venusaur, 'previous'));
        self::assertNull(self::at($venusaur, 'next'));

        self::assertSame('Venusaur', self::at($this->request('GET', '/api/en/pokemon/3'), 'name'));
    }

    public function testAMissingPokemonOrLanguageIsNotFound(): void
    {
        self::assertProblem(404, 'not_found', $this->request('GET', '/api/fr/pokemon/999'));
        self::assertProblem(404, 'not_found', $this->request('GET', '/api/fr/pokemon/99999'));
        self::assertProblem(404, 'not_found', $this->request('GET', '/api/de/pokemon/3'));
    }

    public function testAClientThatHasTheDataAlreadyGetsNotModified(): void
    {
        $this->request('GET', '/api/pokedex');
        $etag = (string) $this->client->getResponse()->getEtag();

        self::assertResponseHeaderSame('Cache-Control', 'max-age=300, public, stale-while-revalidate=86400');
        self::assertStringStartsWith('W/"', $etag);

        $this->request('GET', '/api/pokedex', headers: ['If-None-Match' => $etag]);
        self::assertResponseStatusCodeSame(304);

        // An import that changes something gives a new version.
        $this->client->getContainer()->get(Connection::class)->executeStatement("UPDATE dataset SET updated_at = now() - interval '1 day'");
        $this->request('GET', '/api/pokedex', headers: ['If-None-Match' => $etag]);
        self::assertResponseIsSuccessful();
    }
}
