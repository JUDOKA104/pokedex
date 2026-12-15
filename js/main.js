// Point d'entrée (fourni) : charge les données, puis lance la liste et l'équipe.

/**
 * Affiche une vue et cache les autres.
 * @param {"list" | "detail" | "team"} name
 */
function showView(name) {
  const swap = () => {
    document.querySelectorAll('.view').forEach((view) => {
      view.hidden = view.id !== `view-${name}`;
    });
    window.scrollTo(0, 0);
  };
  // Animation (voir la fin de css/style.css) : en avant vers une fiche ou l'équipe, en arrière vers la liste.
  const current = document.querySelector('.view:not([hidden])');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduceMotion || !current) {
    swap();
    return;
  }
  const same = current.id === `view-${name}`;
  document.documentElement.dataset.direction = same ? 'same' : name === 'list' ? 'back' : 'forward';
  document.startViewTransition(swap);
}

document.querySelectorAll('[data-back]').forEach((button) => {
  button.addEventListener('click', () => showView('list'));
});

document.querySelector('#open-team').addEventListener('click', () => showView('team'));

/**
 * L'étape 1 marche, mais l'étape 2 n'affiche pas encore les cartes : montre ce que ton code a produit,
 * un bandeau avec le nombre de Pokémon, puis le Pokémon n° 7 en JSON. Les cartes de l'étape 2 prennent le relais.
 */
function showDataPreview() {
  const preview = document.querySelector('#data-preview');
  const showIt = allPokemons.length > 0 && listElement.children.length === 0;
  preview.hidden = !showIt;
  if (!showIt) {
    return;
  }
  document.querySelector('#data-preview-title').textContent = `${allPokemons.length} Pokémon chargés`;
  const squirtle = allPokemons.find((pokemon) => pokemon.id === 7) ?? allPokemons[0];
  document.querySelector('#data-preview-json').textContent = JSON.stringify(squirtle, null, 2);
}

async function start() {
  const status = document.querySelector('#list-status');
  try {
    allPokemons = await loadPokedex();
    console.table(allPokemons.slice(0, 5));
    status.textContent = allPokemons.length === 0
      ? "Aucun Pokémon chargé pour l'instant : c'est l'étape 1, dans js/data.js."
      : '';
  } catch (error) {
    // Le réseau (github.io bloqué, pas de connexion) ou une erreur dans js/data.js : la console (F12) dit laquelle.
    console.error(error);
    status.textContent = `Impossible de charger les Pokémon : ${error.message}. Ouvre la console (F12) pour en savoir plus.`;
    status.classList.add('status-error');
    return;
  }
  setupList();
  setupTeam();
  // Au premier affichage seulement : les cartes arrivent l'une après l'autre (css/style.css).
  const list = document.querySelector('#pokemon-list');
  list.classList.add('grid-enter');
  setTimeout(() => list.classList.remove('grid-enter'), 1000);
  refreshList();
  showDataPreview();
}

start();
