// Étape 2 : la liste, la recherche, le tri et la fiche détaillée.
// Niveaux : ★ facile, ★★ moyen, ★★★ difficile. Les fonctions à écrire sont rangées dans cet ordre.
// Chaque fonction a sa spécification juste au-dessus d'elle : ce qu'elle reçoit, ce qu'elle renvoie
// ou ce qu'elle fait (avec le HTML à fabriquer) et ses règles. La page de l'étape 2 dit pourquoi elle
// existe, comment la découper et comment vérifier qu'elle marche. Le CSS est déjà écrit : avec les
// bonnes balises et les bonnes classes, tes éléments sont stylés tout seuls.

/**
 * Les 151 Pokémon propres de l'étape 1.
 * Ici, le tableau est vide : c'est main.js qui le remplit au démarrage, avec
 *   allPokemons = await loadPokedex();
 * Les fichiers JavaScript d'une même page partagent leurs variables globales : main.js peut donc
 * remplir cette variable, et tes fonctions la lisent une fois la page chargée.
 * Vérifie-le : dans la console de index.html, tape allPokemons.length (151).
 */
let allPokemons = [];

/**
 * Les critères choisis par l'utilisateur : ce qu'il cherche, et comment il trie.
 * setupList les met à jour, getVisiblePokemons s'en sert pour calculer la liste à afficher.
 */
const criteria = {
  query: '', // le texte tapé dans la recherche, "" au départ
  sort: 'number', // 'number' (par numéro) ou 'name' (par nom)
};

/** Le Pokémon affiché dans la fiche détaillée (null tant qu'aucune fiche n'est ouverte). */
let currentPokemon = null;

// Les éléments de la page dont tu as besoin, déjà récupérés une fois pour toutes : utilise-les.
const listElement = document.querySelector('#pokemon-list'); // la liste des cartes (<ul>)
const listStatus = document.querySelector('#list-status'); // le message sous la liste
const searchInput = document.querySelector('#search'); // le champ de recherche
const sortButton = document.querySelector('#sort'); // le bouton de tri (# ou A)

/**
 * ★ createCard : la carte d'un Pokémon, prête à être ajoutée à la liste.
 *
 * Reçoit : un Pokémon propre (le format de l'étape 1).
 *   { id: 7, number: "007", name: "Carapuce", image: "https://…/7.png", … }
 * Renvoie : un <li> qui contient sa carte.
 *   <li>
 *     <button type="button" class="card" data-id="7">
 *       <span class="card-number">#007</span>
 *       <img class="card-image" src="https://…/7.png" alt="" width="72" height="72">
 *       <span class="card-name">Carapuce</span>
 *     </button>
 *   </li>
 * Règles :
 *   - elle fabrique l'élément et le renvoie, elle ne l'ajoute pas à la page (c'est le travail de renderList) ;
 *   - les textes se remplissent avec textContent, jamais avec innerHTML ;
 *   - l'image est décorative (le nom est écrit juste en dessous) : son alt reste vide ;
 *   - data-id contient l'identifiant du Pokémon : il dira plus tard sur quelle carte on a cliqué.
 *
 * @param {Pokemon} pokemon
 * @returns {HTMLLIElement}
 */
function createCard(pokemon) {
  // TODO ★ À toi de jouer. Pourquoi, découpage et indices : page de l'étape 2, section « createCard ».
}

/**
 * ★ renderList : affiche la liste de Pokémon qu'on lui donne, une carte par Pokémon.
 *
 * Reçoit : une liste de Pokémon propres (les 151, ou le résultat d'une recherche).
 *   [{ id: 1, name: "Bulbizarre", … }, { id: 2, name: "Herbizarre", … }]
 * Fait :
 *   - vide listElement (la liste #pokemon-list), puis y ajoute une carte par Pokémon (createCard) ;
 *   - si la liste reçue est vide, écrit « Aucun Pokémon ne correspond à votre recherche. » dans listStatus ;
 *   - sinon, vide ce message.
 * Règles :
 *   - elle ne sait pas d'où viennent les Pokémon, ni pourquoi la liste a changé : elle affiche ce qu'on lui donne ;
 *   - les anciennes cartes disparaissent : après une recherche, il ne reste que les nouvelles.
 *
 * @param {Pokemon[]} pokemons
 */
function renderList(pokemons) {
  // TODO ★ À toi de jouer. Pourquoi, découpage et indices : page de l'étape 2, section « renderList ».
}

/**
 * Fourni : met un texte en minuscules et sans accents, pour comparer ce que l'utilisateur tape
 * avec nos données. "Évoli", "EVOLI" et "evoli" deviennent tous "evoli".
 * @param {string} text
 * @returns {string}
 */
function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * ★★ getVisiblePokemons : les Pokémon à afficher, d'après les critères de l'utilisateur.
 *
 * Reçoit : rien. Elle lit allPokemons et criteria, en haut de ce fichier.
 *   criteria = { query: "evoli", sort: "number" }
 * Renvoie : les Pokémon dont le nom contient criteria.query, triés selon criteria.sort.
 *   [{ id: 133, name: "Évoli", … }]
 * Règles :
 *   - la recherche ignore les majuscules et les accents : "evoli" trouve "Évoli" (normalize est fournie) ;
 *   - une recherche vide garde les 151 Pokémon ;
 *   - criteria.sort vaut "number" (tri par id) ou "name" (tri par nom, à la française) ;
 *   - allPokemons ne doit jamais changer d'ordre : trie une copie ;
 *   - elle ne touche pas au DOM (c'est ce qui la rend facile à tester dans tests.html).
 *
 * @returns {Pokemon[]}
 */
function getVisiblePokemons() {
  // TODO ★★ À toi de jouer. Pourquoi, découpage et indices : page de l'étape 2, section « getVisiblePokemons ».
  return allPokemons;
}

/** Fourni : affiche la liste selon les critères actuels. */
function refreshList() {
  renderList(getVisiblePokemons());
}

/**
 * ★★ setupList : branche les événements de la liste. main.js l'appelle une fois, au démarrage.
 *
 * Reçoit : rien.
 * Fait, en trois écouteurs :
 *   1. La recherche : chaque lettre tapée dans searchInput (événement input) met à jour criteria.query,
 *      puis appelle refreshList().
 *   2. Le tri : un clic sur sortButton bascule criteria.sort entre "number" et "name", le texte du bouton
 *      entre "#" et "A", et son aria-label entre "Trier par nom" et "Trier par numéro", puis appelle refreshList().
 *   3. Le clic sur une carte : ouvre sa fiche avec showDetail(id).
 * Règles :
 *   - un seul écouteur de clic pour les 151 cartes, posé sur listElement (délégation d'événements) ;
 *   - un clic entre deux cartes ne fait rien ;
 *   - l'aria-label annonce ce que fera le prochain clic (un lecteur d'écran le lit).
 * ★★★ Les flèches de la fiche (#detail-prev, #detail-next) s'écrivent ici aussi, une fois showDetail écrite :
 *   - elles affichent le Pokémon du numéro précédent ou suivant (le 006 et le 008 depuis le 007),
 *     quel que soit le tri ou la recherche ;
 *   - elles ont besoin de showDetail et de currentPokemon.
 */
function setupList() {
  // TODO ★★ À toi de jouer. Pourquoi, découpage et indices : page de l'étape 2, section « setupList ».
  // TODO ★★★ Les flèches de la fiche : voir la spécification au-dessus de cette fonction. Indices : page de l'étape 2, section « Les flèches ».
}

/**
 * Fourni : la pastille d'un type, pour la fiche.
 *   { key: "water", label: "Eau" } donne <li class="type-pill" data-type="water">Eau</li>
 * @param {{key: string, label: string}} type
 * @returns {HTMLLIElement}
 */
function createTypePill(type) {
  const pill = document.createElement('li');
  pill.className = 'type-pill';
  pill.dataset.type = type.key;
  pill.textContent = type.label;
  return pill;
}

/**
 * Fourni : la ligne d'une statistique, pour la fiche. La barre fait value / 255 de la largeur.
 *   { label: "PV", value: 44 } donne
 *   <li class="stat">
 *     <span class="stat-label">PV</span>
 *     <span class="stat-value">044</span>
 *     <span class="stat-bar"><span class="stat-fill" style="width: 17%"></span></span>
 *   </li>
 * @param {{label: string, value: number}} stat
 * @returns {HTMLLIElement}
 */
function createStatRow(stat) {
  const label = document.createElement('span');
  label.className = 'stat-label';
  label.textContent = stat.label;

  const value = document.createElement('span');
  value.className = 'stat-value';
  value.textContent = String(stat.value).padStart(3, '0');

  const fill = document.createElement('span');
  fill.className = 'stat-fill';
  fill.style.width = `${Math.round((stat.value / 255) * 100)}%`;
  const bar = document.createElement('span');
  bar.className = 'stat-bar';
  bar.append(fill);

  const row = document.createElement('li');
  row.className = 'stat';
  row.append(label, value, bar);
  return row;
}

/**
 * ★★★ showDetail : remplit la fiche d'un Pokémon.
 *
 * Reçoit : l'identifiant d'un Pokémon, un nombre.
 *   7
 * Déjà fourni dans la fonction : retrouver le Pokémon, le garder dans currentPokemon, et afficher la fiche.
 * Un clic sur une carte ouvre donc déjà la fiche, avec ses textes d'attente (« À remplir »).
 * Fait (à toi, au milieu de la fonction) : remplace les textes d'attente par les données du Pokémon.
 *   Les id sont déjà dans index.html :
 *   - #detail-name, #detail-number : le nom, et le numéro avec son # ("#007") ;
 *   - #detail-image : l'image, avec le nom du Pokémon en alt ;
 *   - #detail-weight, #detail-height, #detail-description : le poids, la taille et la description ;
 *   - #detail-abilities : les capacités, une par ligne, reliées par "\n" (le CSS respecte les retours à la ligne) ;
 *   - #view-detail : le type principal (types[0].key) dans l'attribut data-type, qui colore la fiche ;
 *   - #detail-types : une pastille par type, fabriquée par createTypePill(type) (fournie) ;
 *   - #detail-stats : une ligne par statistique, fabriquée par createStatRow(stat) (fournie) ;
 *   - #detail-prev, #detail-next : désactivés (disabled) sur le premier et sur le dernier Pokémon.
 * Règles :
 *   - chaque clic remplace le contenu de la fiche : vide les listes des types et des statistiques avant
 *     de les remplir, sinon les pastilles du Pokémon d'avant restent.
 *
 * @param {number} id
 */
function showDetail(id) {
  // Fourni : retrouver le Pokémon cliqué, et le garder pour les flèches.
  const pokemon = allPokemons.find((item) => item.id === id);
  if (!pokemon) {
    return;
  }
  currentPokemon = pokemon;

  // TODO ★★★ À toi de jouer : remplis la fiche avec ce Pokémon (spécification ci-dessus).
  // Pourquoi, découpage et indices : page de l'étape 2, section « showDetail ».

  // Fourni : le bouton de l'équipe (étape 3), puis l'affichage de la fiche.
  updateTeamButton(pokemon);
  showView('detail');
}
