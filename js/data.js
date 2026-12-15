// Étape 1 : récupérer les Pokémon et transformer les données brutes en objets propres.
// Niveaux : ★ facile, ★★ moyen, ★★★ difficile. Les fonctions sont rangées dans cet ordre.
// Chaque fonction a sa spécification juste au-dessus d'elle : ce qu'elle reçoit (avec un exemple réel),
// ce qu'elle renvoie (avec un exemple) et ses règles. La page de l'étape 1 dit pourquoi elle existe
// et donne des indices.

// L'adresse du jeu de données. Si « Impossible de charger les Pokémon » s'affiche et que la console
// dit « Failed to fetch », ton réseau bloque peut-être github.io : utilise la copie de ce dépôt
// (le dossier data/). Remplace la ligne active par celle en commentaire. Attention : cette copie ne
// se charge que si la page est ouverte par un serveur local (une adresse en http://localhost),
// pas en double-cliquant sur index.html (le navigateur refuse fetch sur les adresses file://).
// const DATA_URL = 'data/';
const DATA_URL = 'https://mickaellambert-training.github.io/pokedex-data/';

/** Les libellés français des statistiques, dans l'ordre d'affichage (fourni, pour getStats). */
const STAT_LABELS = {
  hp: 'PV',
  attack: 'ATQ',
  defense: 'DÉF',
  'special-attack': 'ATQ SPÉ',
  'special-defense': 'DÉF SPÉ',
  speed: 'VIT',
};

// ---------- ★ Les petites transformations ----------

/**
 * ★ formatNumber : le numéro du Pokémon sur trois chiffres.
 *
 * Reçoit : l'identifiant d'un Pokémon brut (rawPokemon.id), un nombre.
 *   7
 * Renvoie : une chaîne de trois chiffres.
 *   "007"
 * Règles :
 *   - complète avec des zéros à gauche : 25 donne "025" ;
 *   - un nombre qui a déjà trois chiffres ne change pas : 151 donne "151".
 *
 * @param {number} id
 * @returns {string}
 */
function formatNumber(id) {
  // TODO ★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « formatNumber ».
}

/**
 * ★ getFrenchName : le nom français, parmi les noms dans toutes les langues.
 *
 * Reçoit : le tableau names d'un Pokémon brut (rawPokemon.names).
 *   [
 *     { language: "fr", name: "Carapuce" },
 *     { language: "en", name: "Squirtle" },
 *     { language: "ja", name: "ゼニガメ" }
 *   ]
 * Renvoie : le nom dont la langue est "fr".
 *   "Carapuce"
 * Règles :
 *   - le nom français n'est pas toujours le premier du tableau : cherche-le par sa langue ;
 *   - s'il n'y a pas de nom français, renvoie "".
 *
 * @param {{language: string, name: string}[]} names
 * @returns {string}
 */
function getFrenchName(names) {
  // TODO ★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « getFrenchName ».
}

/**
 * ★ getImage : l'adresse de la grande illustration officielle.
 *
 * Reçoit : l'objet sprites d'un Pokémon brut (rawPokemon.sprites).
 *   {
 *     front_default: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/7.png",
 *     other: {
 *       "official-artwork": {
 *         front_default: "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/7.png"
 *       }
 *     }
 *   }
 * Renvoie : l'adresse rangée sous other, puis "official-artwork", puis front_default.
 *   "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/7.png"
 * Règles :
 *   - pas la petite image du premier front_default : celle de "official-artwork" ;
 *   - la clé "official-artwork" contient un tiret : lis-la avec des crochets, pas avec un point.
 *
 * @param {object} sprites
 * @returns {string}
 */
function getImage(sprites) {
  // TODO ★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « getImage ».
}

// ---------- ★★ Une fonction par champ, puis l'assemblage ----------

/**
 * ★★ formatHeight : la taille en mètres, à la française.
 *
 * Reçoit : la taille d'un Pokémon brut (rawPokemon.height), en décimètres.
 *   5
 * Renvoie : une chaîne en mètres, avec une virgule et toujours un chiffre après la virgule.
 *   "0,5 m"
 * Règles :
 *   - 1 mètre = 10 décimètres : 17 donne "1,7 m" ;
 *   - un chiffre après la virgule, même s'il vaut 0 : 20 donne "2,0 m".
 *
 * @param {number} decimeters
 * @returns {string}
 */
function formatHeight(decimeters) {
  // TODO ★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « formatHeight et formatWeight ».
}

/**
 * ★★ formatWeight : le poids en kilos, à la française.
 *
 * Reçoit : le poids d'un Pokémon brut (rawPokemon.weight), en hectogrammes.
 *   90
 * Renvoie : une chaîne en kilos, avec une virgule et toujours un chiffre après la virgule.
 *   "9,0 kg"
 * Règles :
 *   - 1 kilo = 10 hectogrammes : 69 donne "6,9 kg" ;
 *   - un chiffre après la virgule, même s'il vaut 0 : 90 donne "9,0 kg", pas "9 kg".
 *
 * @param {number} hectograms
 * @returns {string}
 */
function formatWeight(hectograms) {
  // TODO ★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « formatHeight et formatWeight ».
}

/**
 * ★★ getDescription : la description la plus récente, en français, sur une seule ligne.
 *
 * Reçoit : le tableau flavor_text_entries d'un Pokémon brut (rawPokemon.flavor_text_entries),
 * une description par version du jeu, en anglais et en français, dans l'ordre des sorties.
 * Extrait réel du Pokémon n° 7 (il en a 48) :
 *   [
 *     { flavor_text: "After birth, its\nback swells and\nhardens into a\fshell. …", language: "en", version: "red" },
 *     …
 *     { flavor_text: "Il se réfugie dans sa carapace\net réplique en éclaboussant\nl’ennemi à la première occasion.", language: "fr", version: "black" },
 *     …
 *     { flavor_text: "Il se protège en se réfugiant dans sa carapace, et réplique en projetant de l’eau sur ses ennemis dès que ces derniers baissent leur garde.", language: "fr", version: "legends-za" }
 *   ]
 * Renvoie : la DERNIÈRE description dont la langue est "fr", en une seule ligne.
 *   "Il se protège en se réfugiant dans sa carapace, et réplique en projetant de l’eau sur ses ennemis dès que ces derniers baissent leur garde."
 * Règles :
 *   - les vieilles versions coupent le texte avec des retours à la ligne (\n) et des sauts de page (\f) :
 *     remplace chacun par une espace, et pas deux espaces à la suite ;
 *   - pas d'espace au début ni à la fin ;
 *   - s'il n'y a aucune description française, renvoie "".
 *
 * @param {{flavor_text: string, language: string, version: string}[]} descriptions
 * @returns {string}
 */
function getDescription(descriptions) {
  // TODO ★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « getDescription ».
}

/**
 * ★★ getTypes : les types du Pokémon, avec leur nom français.
 *
 * Reçoit :
 *   - rawTypes, le tableau types d'un Pokémon brut (rawPokemon.types). Ici le Pokémon n° 1 :
 *       [{ slot: 1, type: "grass" }, { slot: 2, type: "poison" }]
 *   - typesList, la liste de types.json (les 17 types, déjà chargée par loadPokedex) :
 *       [
 *         { name: "normal", names: { fr: "Normal", en: "Normal" } },
 *         …
 *         { name: "grass", names: { fr: "Plante", en: "Grass" } },
 *         …
 *       ]
 * Renvoie : un objet { key, label } par type, dans le même ordre que rawTypes.
 *   [{ key: "grass", label: "Plante" }, { key: "poison", label: "Poison" }]
 * Règles :
 *   - key garde le nom anglais : le CSS colore chaque type avec (data-type="grass") ;
 *   - label est le nom français, retrouvé dans typesList avec la clé (name === "grass").
 *
 * @param {{slot: number, type: string}[]} rawTypes
 * @param {{name: string, names: {fr: string, en: string}}[]} typesList
 * @returns {{key: string, label: string}[]}
 */
function getTypes(rawTypes, typesList) {
  // TODO ★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « getTypes et getAbilities ».
}

/**
 * ★★ getAbilities : les noms français des capacités du Pokémon.
 *
 * Reçoit :
 *   - rawAbilities, le tableau abilities d'un Pokémon brut (rawPokemon.abilities). Ici le Pokémon n° 7 :
 *       [{ ability: "torrent", is_hidden: false }, { ability: "rain-dish", is_hidden: true }]
 *   - abilitiesList, la liste de abilities.json (114 capacités, déjà chargée par loadPokedex) :
 *       [
 *         { name: "stench", names: { fr: "Puanteur", en: "Stench" } },
 *         …
 *         { name: "rain-dish", names: { fr: "Cuvette", en: "Rain Dish" } },
 *         { name: "torrent", names: { fr: "Torrent", en: "Torrent" } },
 *         …
 *       ]
 * Renvoie : un tableau de chaînes, les noms français, dans le même ordre que rawAbilities.
 *   ["Torrent", "Cuvette"]
 * Règles :
 *   - même principe que getTypes, mais on ne garde que le libellé (pas d'objet { key, label }) ;
 *   - les capacités cachées (is_hidden: true) sont gardées.
 *
 * @param {{ability: string, is_hidden: boolean}[]} rawAbilities
 * @param {{name: string, names: {fr: string, en: string}}[]} abilitiesList
 * @returns {string[]}
 */
function getAbilities(rawAbilities, abilitiesList) {
  // TODO ★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « getTypes et getAbilities ».
}

/**
 * ★★ getStats : les six statistiques, avec leur libellé français.
 *
 * Reçoit : le tableau stats d'un Pokémon brut (rawPokemon.stats). Ici le Pokémon n° 7 :
 *   [
 *     { base_stat: 44, stat: "hp" },
 *     { base_stat: 48, stat: "attack" },
 *     { base_stat: 65, stat: "defense" },
 *     { base_stat: 50, stat: "special-attack" },
 *     { base_stat: 64, stat: "special-defense" },
 *     { base_stat: 43, stat: "speed" }
 *   ]
 * Renvoie : un objet { key, label, value } par statistique, dans le même ordre.
 *   [
 *     { key: "hp", label: "PV", value: 44 },
 *     { key: "attack", label: "ATQ", value: 48 },
 *     …
 *     { key: "speed", label: "VIT", value: 43 }
 *   ]
 * Règles :
 *   - key est le nom anglais de la statistique (stat), value sa valeur (base_stat) ;
 *   - label se lit dans STAT_LABELS, en haut de ce fichier : STAT_LABELS["hp"] vaut "PV".
 *
 * @param {{base_stat: number, stat: string}[]} rawStats
 * @returns {{key: string, label: string, value: number}[]}
 */
function getStats(rawStats) {
  // TODO ★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « getStats ».
}

/**
 * ★★ toPokemon : l'assemblage. Transforme un Pokémon brut en Pokémon propre (voir le type Pokemon
 * en bas du fichier) en appelant tes fonctions, une par champ.
 *
 * Reçoit :
 *   - rawPokemon, un élément de pokemons.json : { id: 7, names: […], height: 5, weight: 90,
 *     types: […], stats: […], abilities: […], flavor_text_entries: […], sprites: {…} } ;
 *   - typesList, la liste de types.json ;
 *   - abilitiesList, la liste de abilities.json.
 * Renvoie : le Pokémon propre.
 *   {
 *     id: 7,
 *     number: "007",
 *     name: "Carapuce",
 *     types: [{ key: "water", label: "Eau" }],
 *     height: "0,5 m",
 *     weight: "9,0 kg",
 *     abilities: ["Torrent", "Cuvette"],
 *     description: "Il se protège en se réfugiant dans sa carapace, et réplique…",
 *     image: "https://raw.githubusercontent.com/…/official-artwork/7.png",
 *     stats: [{ key: "hp", label: "PV", value: 44 }, …]
 *   }
 * Règles :
 *   - chaque champ tient en une ligne : un appel à une de tes fonctions, avec le bon morceau de rawPokemon ;
 *   - pas de map ni de find ici : ils sont dans getTypes, getAbilities et getStats.
 *
 * @param {object} rawPokemon un élément de pokemons.json
 * @param {{name: string, names: {fr: string, en: string}}[]} typesList
 * @param {{name: string, names: {fr: string, en: string}}[]} abilitiesList
 * @returns {Pokemon}
 */
function toPokemon(rawPokemon, typesList, abilitiesList) {
  // TODO ★★ À toi de jouer : remplace chaque valeur vide par l'appel d'une de tes fonctions.
  // Pourquoi et indices : page de l'étape 1, section « toPokemon ».
  return {
    id: rawPokemon.id,
    number: '', // TODO formatNumber
    name: '', // TODO getFrenchName
    types: [], // TODO getTypes
    height: '', // TODO formatHeight
    weight: '', // TODO formatWeight
    abilities: [], // TODO getAbilities
    description: '', // TODO getDescription
    image: '', // TODO getImage
    stats: [], // TODO getStats
  };
}

// ---------- ★★★ Le chargement ----------

/**
 * ★★★ fetchJson : télécharge un fichier JSON du jeu de données et renvoie son contenu.
 *
 * Reçoit : un nom de fichier du jeu de données.
 *   "types.json"
 * Renvoie : une promesse (la fonction est async). Avec await, on obtient le contenu du fichier,
 * déjà converti depuis le JSON. Pour "types.json", la liste des 17 types :
 *   [{ name: "normal", names: { fr: "Normal", en: "Normal" } }, …]
 * Règles :
 *   - l'adresse complète, c'est DATA_URL suivi du nom du fichier ;
 *   - fetch ne lance PAS d'erreur quand le serveur répond 404 ou 500 : teste response.ok, et s'il vaut
 *     false, lance toi-même une erreur (throw new Error(…)) qui dit quel fichier n'a pas pu être chargé.
 *     Sinon, tu lirais la page d'erreur du serveur comme si c'étaient tes données ;
 *   - fetch, puis response.json(), renvoient chacun une promesse : un await pour chacun.
 * Pour revoir fetch, async et await : la slide 14 du deck « L'essentiel de JavaScript », et le chapitre
 * https://formation.mickaellambert.fr/chapters/js-fetch/#attendre-avec-async-et-await
 *
 * @param {string} fileName par exemple "pokemons.json"
 * @returns {Promise<any>}
 */
async function fetchJson(fileName) {
  // TODO ★★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « fetchJson ».
}

/**
 * ★★★ loadPokedex : charge les trois fichiers et renvoie les 151 Pokémon propres.
 * C'est la fonction que main.js appelle au démarrage de la page.
 *
 * Reçoit : rien.
 * Renvoie : une promesse. Avec await, on obtient un tableau de 151 Pokémon propres, rangés par numéro.
 *   [
 *     { id: 1, number: "001", name: "Bulbizarre", types: [{ key: "grass", label: "Plante" }, …], … },
 *     …
 *     { id: 151, number: "151", name: "Mew", … }
 *   ]
 * Règles :
 *   - charge pokemons.json, types.json et abilities.json avec fetchJson ;
 *   - transforme chaque Pokémon brut avec toPokemon, qui reçoit aussi la liste des types et celle des capacités ;
 *   - ne transforme rien ici : tout le travail est dans toPokemon et les fonctions qu'elle appelle.
 *
 * @returns {Promise<Pokemon[]>}
 */
async function loadPokedex() {
  // TODO ★★★ À toi de jouer. Pourquoi et indices : page de l'étape 1, section « loadPokedex ».
  return [];
}

/**
 * Un Pokémon propre, celui que l'écran affiche. Par exemple le n° 7 :
 * @typedef {object} Pokemon
 * @property {number} id 7
 * @property {string} number "007"
 * @property {string} name "Carapuce"
 * @property {{key: string, label: string}[]} types [{ key: "water", label: "Eau" }]
 * @property {string} height "0,5 m"
 * @property {string} weight "9,0 kg"
 * @property {string[]} abilities ["Torrent", "Cuvette"]
 * @property {string} description "Il se protège en se réfugiant dans sa carapace…"
 * @property {string} image l'adresse de l'illustration officielle
 * @property {{key: string, label: string, value: number}[]} stats [{ key: "hp", label: "PV", value: 44 }, …]
 */
