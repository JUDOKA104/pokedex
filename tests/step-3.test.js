// Step 3 tests: js/team.js. Only the rules: the team view is checked on screen.
// Run them by opening tests.html?step=3.

const teamSample = [1, 4, 7, 25, 39, 52, 133].map((id) => ({ id, name: `Pokémon ${id}` }));

describe('Étape 3 · Les règles de l’équipe (js/team.js)', () => {
  test('★ isInTeam dit si un Pokémon est dans l’équipe', () => {
    team = [7];
    expect(isInTeam(7)).toBe(true);
    expect(isInTeam(1)).toBe(false);
  });
  test('★★ addToTeam ajoute un Pokémon et renvoie ok: true avec un message', () => {
    allPokemons = teamSample;
    team = [];
    const result = addToTeam(7);
    expect(result.ok).toBe(true);
    expect(result.message).toBeTruthy();
    expect(team).toEqual([7]);
  }, { hint: 'Après push(), renvoie un objet { ok: true, message: \'…\' }.' });
  test('★★ addToTeam refuse un doublon, avec un message', () => {
    allPokemons = teamSample;
    team = [7];
    const result = addToTeam(7);
    expect(result.ok).toBe(false);
    expect(result.message).toBeTruthy();
    expect(team).toEqual([7]);
  }, { hint: 'Vérifie isInTeam(id) avant d\'ajouter, et renvoie { ok: false, message }.' });
  test('★★ addToTeam refuse un 7e Pokémon, avec un message', () => {
    allPokemons = teamSample;
    team = [1, 4, 7, 25, 39, 52];
    const result = addToTeam(133);
    expect(result.ok).toBe(false);
    expect(result.message).toBeTruthy();
    expect(team).toHaveLength(6);
  }, { hint: 'Compare team.length avec TEAM_MAX avant d\'ajouter.' });
  test('★ removeFromTeam retire le Pokémon et garde l’ordre des autres', () => {
    team = [1, 4, 7];
    removeFromTeam(4);
    expect(team).toEqual([1, 7]);
  });
});
