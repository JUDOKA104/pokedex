<?php

declare(strict_types=1);

namespace App\Tests\Api;

/**
 * The Pokédex of the tests: Bulbizarre (1), Herbizarre (2), Florizarre (3), and two forms of Florizarre,
 * Mega (10033) and Gigantamax (10195).
 */
final class TeamApiTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->importPokedex();
        $this->register();
    }

    public function testCreatesReadsChangesAndDeletesATeam(): void
    {
        $team = $this->request('POST', '/api/teams', ['name' => '  Kanto  ', 'members' => [3, 1]]);

        self::assertResponseStatusCodeSame(201);
        self::assertSame(['Kanto', [3, 1], null], [self::at($team, 'name'), self::at($team, 'members'), self::at($team, 'shareToken')]);
        $id = self::id($team);
        self::assertResponseHeaderSame('Location', '/api/teams/'.$id);
        self::assertStringContainsString('no-store', (string) $this->client->getResponse()->headers->get('Cache-Control'));

        $team = $this->request('PUT', '/api/teams/'.$id, ['name' => 'Kanto 2', 'members' => [10033, 2]]);
        self::assertSame(['Kanto 2', [10033, 2]], [self::at($team, 'name'), self::at($team, 'members')]);
        self::assertSame([$id], self::pluck($this->request('GET', '/api/teams'), 'id'));

        $this->request('DELETE', '/api/teams/'.$id);
        self::assertResponseStatusCodeSame(204);
        self::assertProblem(404, 'not_found', $this->request('GET', '/api/teams/'.$id));
        self::assertSame([], $this->request('GET', '/api/teams'));
    }

    public function testATeamFollowsTheRules(): void
    {
        $violations = self::violations($this->request('POST', '/api/teams', ['name' => ' ', 'members' => []]));
        self::assertSame(['name', 'members'], array_keys($violations));
        self::assertSame(['too_few'], $violations['members']);

        $violations = self::violations($this->request('POST', '/api/teams', ['name' => str_repeat('a', 41), 'members' => [1, 2, 3, 1, 2, 3, 1]]));
        self::assertSame(['too_long'], $violations['name']);
        self::assertSame(['too_many'], $violations['members']);

        // A character that turns the text around would let a shared name pass for another.
        $violations = self::violations($this->request('POST', '/api/teams', ['name' => "Kanto\u{202E}xet", 'members' => [1]]));
        self::assertSame(['regex_failed'], $violations['name']);

        // One Pokémon of each species: Méga-Florizarre is a Florizarre.
        $violations = self::violations($this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [3, 999, 10033]]));
        self::assertSame(['unknown_pokemon'], $violations['members[1]']);
        self::assertSame(['duplicate_species'], $violations['members[2]']);
    }

    /**
     * A huge list costs one check and one error, not one per item: no worker spends its time on it.
     */
    public function testATeamIsAListOfPokemon(): void
    {
        self::assertProblem(422, 'invalid_input', $this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => ['a' => 1]]));
    }

    public function testAMethodIsWhatTheRequestSays(): void
    {
        $id = self::at($this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [1]]), 'id');
        self::assertIsString($id);

        // A POST that asks to pass for a DELETE stays a POST: the route has none.
        $this->request('POST', '/api/teams/'.$id, [], ['X-HTTP-Method-Override' => 'DELETE']);
        self::assertResponseStatusCodeSame(405);
        $this->request('GET', '/api/teams/'.$id);
        self::assertResponseIsSuccessful();
    }

    public function testAnOversizedTeamIsRefusedAtOnce(): void
    {
        $violations = self::violations($this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => array_fill(0, 20000, 1)]));
        self::assertSame(['members'], array_keys($violations));
        self::assertSame(['too_many'], $violations['members']);

        // Beyond what PostgreSQL stores: an invalid identifier, not a crash.
        $violations = self::violations($this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [40000]]));
        self::assertSame(['not_in_range'], $violations['members[0]']);
    }

    public function testATeamOfAnotherAccountDoesNotExistForYou(): void
    {
        $id = self::id($this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [1]]));
        $this->signOut();
        $this->register('ash@example.com');

        self::assertProblem(404, 'not_found', $this->request('GET', '/api/teams/'.$id));
        self::assertProblem(404, 'not_found', $this->request('PUT', '/api/teams/'.$id, ['name' => 'Mine', 'members' => [2]]));
        self::assertProblem(404, 'not_found', $this->request('DELETE', '/api/teams/'.$id));
        self::assertProblem(404, 'not_found', $this->request('GET', '/api/teams/not-an-id'));
        self::assertSame([], $this->request('GET', '/api/teams'));
    }

    public function testASharedTeamIsReadableByAnyoneWithItsLink(): void
    {
        $id = self::id($this->request('POST', '/api/teams', ['name' => 'Kanto', 'members' => [1, 3]]));

        $token = self::at($this->request('PUT', '/api/teams/'.$id.'/share'), 'shareToken');
        self::assertIsString($token);
        self::assertMatchesRegularExpression('/^[\w-]{22}$/', $token);
        self::assertSame($token, self::at($this->request('PUT', '/api/teams/'.$id.'/share'), 'shareToken'));
        $this->signOut();

        $shared = $this->request('GET', '/api/shared-teams/'.$token);
        self::assertResponseIsSuccessful();
        self::assertSame(['name', 'members', 'updatedAt'], array_keys($shared));
        self::assertSame([1, 3], $shared['members']);

        $this->signIn();
        $this->request('DELETE', '/api/teams/'.$id.'/share');
        self::assertResponseStatusCodeSame(204);
        self::assertProblem(404, 'not_found', $this->request('GET', '/api/shared-teams/'.$token));
    }

    /**
     * @param array<mixed> $team
     */
    private static function id(array $team): string
    {
        $id = self::at($team, 'id');
        self::assertIsString($id);

        return $id;
    }
}
