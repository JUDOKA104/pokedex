// Tests de l'étape 1 : js/data.js. Lance-les en ouvrant tests.html (ou tests.html?step=1).

// Un Pokémon brut raccourci, au format de pokemons.json.
const rawSquirtle = {
  id: 7,
  names: [
    { language: 'en', name: 'Squirtle' },
    { language: 'fr', name: 'Carapuce' },
  ],
  height: 5,
  weight: 90,
  types: [{ slot: 1, type: 'water' }],
  abilities: [
    { ability: 'torrent', is_hidden: false },
    { ability: 'rain-dish', is_hidden: true },
  ],
  stats: [
    { stat: 'hp', base_stat: 44 },
    { stat: 'attack', base_stat: 48 },
  ],
  flavor_text_entries: [
    { flavor_text: 'Old text.', language: 'fr', version: 'x' },
    { flavor_text: 'After birth,\nits back swells.', language: 'en', version: 'red' },
    { flavor_text: 'Il se protège\nen se réfugiant\fdans sa carapace.', language: 'fr', version: 'y' },
  ],
  sprites: {
    front_default: 'https://example.com/small/7.png',
    other: { 'official-artwork': { front_default: 'https://example.com/7.png' } },
  },
};

// Des extraits de types.json et de abilities.json, dans le désordre comme les vrais fichiers.
const sampleTypesList = [
  { name: 'poison', names: { fr: 'Poison', en: 'Poison' } },
  { name: 'water', names: { fr: 'Eau', en: 'Water' } },
  { name: 'grass', names: { fr: 'Plante', en: 'Grass' } },
];
const sampleAbilitiesList = [
  { name: 'rain-dish', names: { fr: 'Cuvette', en: 'Rain Dish' } },
  { name: 'overgrow', names: { fr: 'Engrais', en: 'Overgrow' } },
  { name: 'torrent', names: { fr: 'Torrent', en: 'Torrent' } },
];

describe('Étape 1 · Les données (js/data.js)', () => {
  test('★ formatNumber(7) renvoie "007"', () => {
    expect(formatNumber(7)).toBe('007');
  });
  test('★ formatNumber(151) renvoie "151"', () => {
    expect(formatNumber(151)).toBe('151');
  });
  test('★ getFrenchName trouve le nom français', () => {
    expect(getFrenchName(rawSquirtle.names)).toBe('Carapuce');
  });
  test('★ getImage renvoie l’adresse de l’illustration officielle', () => {
    expect(getImage(rawSquirtle.sprites)).toBe('https://example.com/7.png');
  }, { hint: 'Suis le chemin : sprites.other, puis la clé "official-artwork" entre crochets (à cause du tiret), puis front_default.' });
  test('★★ formatHeight(7) renvoie "0,7 m"', () => {
    expect(formatHeight(7)).toBe('0,7 m');
  }, { hint: 'La taille est en décimètres : divise par 10, puis toLocaleString(\'fr-FR\', { minimumFractionDigits: 1 }) met la virgule et garde un chiffre après.' });
  test('★★ formatWeight(90) renvoie "9,0 kg", avec un chiffre après la virgule', () => {
    expect(formatWeight(90)).toBe('9,0 kg');
  }, { hint: 'Le poids est en hectogrammes : même principe que formatHeight, avec « kg ». minimumFractionDigits: 1 garde le 0 de 9,0.' });
  test('★★ getDescription renvoie la dernière description française, sans \\n ni \\f', () => {
    expect(getDescription(rawSquirtle.flavor_text_entries)).toBe('Il se protège en se réfugiant dans sa carapace.');
  }, { hint: 'filter() sur language === \'fr\', prends le dernier élément, puis replace() les \\n et \\f par des espaces.' });
  test('★★ getDescription renvoie "" sans description française', () => {
    expect(getDescription([{ flavor_text: 'Hello', language: 'en', version: 'red' }])).toBe('');
  }, { hint: 'Sans élément français, le dernier élément du tableau filtré est undefined : vérifie-le avant de lire flavor_text.' });
  test('★★ getTypes renvoie { key, label } pour chaque type, dans l’ordre', () => {
    const rawTypes = [{ slot: 1, type: 'grass' }, { slot: 2, type: 'poison' }];
    expect(getTypes(rawTypes, sampleTypesList)).toEqual([
      { key: 'grass', label: 'Plante' },
      { key: 'poison', label: 'Poison' },
    ]);
  }, { hint: 'map() sur rawTypes ; pour chaque type, find() dans typesList l\'élément dont name vaut ce type, puis renvoie { key, label } (parenthèses autour des accolades dans une fonction fléchée).' });
  test('★★ getAbilities renvoie les noms français des capacités', () => {
    expect(getAbilities(rawSquirtle.abilities, sampleAbilitiesList)).toEqual(['Torrent', 'Cuvette']);
  }, { hint: 'Même principe que getTypes, avec ability à la place de type, et seulement le libellé : names.fr.' });
  test('★★ getStats renvoie { key, label, value } pour chaque statistique', () => {
    expect(getStats(rawSquirtle.stats)).toEqual([
      { key: 'hp', label: 'PV', value: 44 },
      { key: 'attack', label: 'ATQ', value: 48 },
    ]);
  }, { hint: 'map() sur rawStats ; le libellé se lit dans STAT_LABELS avec la clé stat : STAT_LABELS[rawStat.stat].' });
  test('★★ toPokemon assemble un Pokémon propre', () => {
    const pokemon = toPokemon(rawSquirtle, sampleTypesList, sampleAbilitiesList);
    expect(pokemon).toEqual({
      id: 7,
      number: '007',
      name: 'Carapuce',
      types: [{ key: 'water', label: 'Eau' }],
      height: '0,5 m',
      weight: '9,0 kg',
      abilities: ['Torrent', 'Cuvette'],
      description: 'Il se protège en se réfugiant dans sa carapace.',
      image: 'https://example.com/7.png',
      stats: [
        { key: 'hp', label: 'PV', value: 44 },
        { key: 'attack', label: 'ATQ', value: 48 },
      ],
    });
  }, { hint: 'Chaque champ est l\'appel d\'une de tes fonctions avec le bon morceau de rawPokemon : number: formatNumber(rawPokemon.id), types: getTypes(rawPokemon.types, typesList)… Compare avec l\'Attendu ci-dessus.' });
  test('★★★ fetchJson("types.json") renvoie les 17 types', async () => {
    expect(await fetchJson('types.json')).toHaveLength(17);
  }, { hint: 'await fetch(DATA_URL + fileName), puis return await response.json(). « Failed to fetch » : la requête n\'est même pas partie. Ouvre dans un onglet l\'adresse construite avec DATA_URL + fileName, puis vérifie ta connexion. Avec la copie locale (DATA_URL = \'data/\'), la page doit être ouverte par un serveur local, pas en double-cliquant.' });
  test('★★★ fetchJson lance une erreur quand la réponse n’est pas bonne (404)', async () => {
    // Une 404 dont le corps est du JSON valide : seul un test de response.ok peut en faire une erreur.
    const dashboardFetch = window.fetch;
    window.fetch = async () => new Response('[]', { status: 404, statusText: 'Not Found' });
    try {
      await expect(fetchJson('missing.json')).toReject();
    } finally {
      window.fetch = dashboardFetch;
    }
  }, { hint: 'fetch() ne lance pas d\'erreur sur une 404 : regarde response.ok et lance toi-même une Error.' });
  test('★★★ loadPokedex renvoie les 151 Pokémon', async () => {
    const pokemons = await loadPokedex();
    expect(pokemons).toHaveLength(151);
    expect(pokemons[6].name).toBe('Carapuce');
    expect(pokemons[6].types[0].label).toBe('Eau');
  }, { hint: 'Trois await fetchJson(…) : les Pokémon bruts, la liste des types, celle des capacités. Puis map() sur les Pokémon bruts, qui appelle toPokemon(rawPokemon, typesList, abilitiesList).' });
});
