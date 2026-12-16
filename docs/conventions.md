# Conventions

## Branches

Le travail est découpé en jalons (une branche `day-N`) et en fonctionnalités (une branche `feat/…`).

```
main ◄── day-1 ◄── feat/project-skeleton
               ◄── feat/docker-stack
               ◄── feat/pokeapi-import
     ◄── day-2 ◄── feat/…
```

- `main` ne contient que des jalons terminés.
- `day-N` est la branche d'intégration du jalon. Elle part de `main` (ou du jalon précédent).
- `feat/…`, `fix/…`, `chore/…` partent de `day-N`. Une PR par fonctionnalité, vers `day-N`.
- En fin de jalon : une PR `day-N` vers `main`, puis un tag (`v0.1.0`, `v0.2.0`…).

| Jalon                        | Contenu                                                              |
| ---------------------------- | -------------------------------------------------------------------- |
| `day-1` · Socle et données   | squelette du projet, stack Docker, schéma PostgreSQL, import PokéAPI |
| `day-2` · Pokédex et équipes | API et écrans du catalogue, de la fiche et des équipes               |
| `day-3` · Production         | image de production, CI GitHub Actions, Docker Hub, mise en ligne    |

## Commits

[Conventional Commits](https://www.conventionalcommits.org/fr/v1.0.0/) : `type(portée): message`.

- La portée est obligatoire.
- Le message est en anglais, à l'impératif, commence par une minuscule, sans point final, et la ligne entière fait 72 caractères au plus.
- Il dit à lui seul ce que fait le commit : pas de description sous le titre. Le détail (contexte, choix, comment vérifier) va dans la description de la PR.
- Peu de commits, bien groupés : un commit par grand morceau de la fonctionnalité, pas par fichier ni par petite portée. Une branche en compte en général de deux à quatre (par exemple : la fonctionnalité, la CI, la documentation).
- La portée est la partie principale touchée par le commit, même s'il en modifie d'autres au passage (la config de l'API qui accompagne la stack Docker, par exemple).

| Types      | Usage                                                  |
| ---------- | ------------------------------------------------------ |
| `feat`     | nouvelle fonctionnalité                                |
| `fix`      | correction de bug                                      |
| `refactor` | code réorganisé, même comportement                     |
| `perf`     | performance                                            |
| `test`     | tests ajoutés ou corrigés                              |
| `docs`     | documentation                                          |
| `style`    | mise en forme du code, sans changement de comportement |
| `build`    | dépendances, build, images Docker                      |
| `ci`       | intégration continue                                   |
| `chore`    | configuration et outillage du dépôt                    |

| Portées   | Partie du dépôt                                                                            |
| --------- | ------------------------------------------------------------------------------------------ |
| `api`     | `apps/api`                                                                                 |
| `web`     | `apps/web`                                                                                 |
| `docker`  | `compose.yaml`, `compose.dev.yaml`, `docker/`                                              |
| `db`      | schéma et migrations                                                                       |
| `import`  | import PokéAPI                                                                             |
| `media`   | chaîne de traitement des images et des cris (`media/`)                                     |
| `actions` | `.github/`                                                                                 |
| `repo`    | racine du dépôt et documentation générale (`.gitignore`, `LICENSE`, `README.md`, `docs/`…) |

Exemples : `feat(api): list the pokémon with pagination`, `ci(actions): cache the composer dependencies`.

## Code

- Code, noms et commentaires en anglais.
- Une classe ou un composant par fichier. Petites fonctions, un seul rôle chacune.
- Un commentaire explique le pourquoi, jamais ce que le code dit déjà.
- Avant chaque PR, tout passe : `php bin/qa` (API), `npm run qa` (front, et scripts du dépôt depuis la racine) et `node docker/qa.mjs` (stack de dev, parcours dans le navigateur compris). Avant une PR vers `main`, ou après avoir touché à `docker/prod`, aussi `node docker/qa-production.mjs` (image de production).
- Aucun identifiant ni secret dans le dépôt, même pour le dev : ils vivent dans des fichiers ignorés par Git (`.env` à la racine, `.env.local` dans les applications) ou dans des variables d'environnement. Le dépôt ne versionne que les noms des réglages (`.env.example`).

## Intégration continue

Le workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) tourne sur chaque PR (quelle que soit sa branche cible) et après chaque merge dans `main`. Il ne contient pas de logique : il appelle les mêmes commandes qu'en local (`php bin/qa`, `npm run qa`, `node docker/qa.mjs`, `node docker/qa-production.mjs`) et des actions composites.

Les contrôles de dev tournent à chaque fois, quelle que soit la partie modifiée : le but est d'attraper toute régression. L'image de production ne se vérifie que là où elle se fabrique : sur les PR vers `main` et sur `main`. Ailleurs, son job est sauté, et le rapport le dit.

| Job                         | Rôle                                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API (Symfony)`             | PHP-CS-Fixer, PHPStan, `composer audit`, PHPUnit (sur un PostgreSQL jetable, sans mot de passe), en parallèle                                                                                     |
| `Web (React)`               | Prettier, oxlint, `npm audit`, Vitest et build (TypeScript compris), en parallèle                                                                                                                 |
| `Stack (Docker)`            | construit les images de dev, démarre la stack, vérifie l'API, PostgreSQL (schéma à jour) et le front, puis les parcours dans Chromium                                                             |
| `Production image (Docker)` | PR vers `main` et `main` seulement : construit l'image, la démarre sans archive (import depuis PokéAPI), vérifie pages, en-têtes, API, attaques, rôle PostgreSQL, secrets, parcours et Lighthouse |
| `Repository (scripts)`      | Prettier (scripts, YAML, Markdown), oxlint et `node:test` sur tout ce qui est hors de `apps/`, en parallèle                                                                                       |
| `CI`                        | passe seulement si les jobs ci-dessus passent (ou sont sautés exprès)                                                                                                                             |

Les jobs `API (Symfony)`, `Web (React)`, `Stack (Docker)`, `Production image (Docker)` et `Repository (scripts)` publient leurs résultats ; le job `CI` en tire un rapport qualité unique sur la page du run : un verdict, un tableau de tous les contrôles (application, outil, résultat, détails, durée) et, pour chaque contrôle en échec, la fin de sa sortie dans un bloc dépliable. Les erreurs de PHPStan et de Vitest apparaissent aussi en annotations dans l'onglet _Files changed_ de la PR.

Chaque job prend la version de Node de `.nvmrc`, pas celle installée sur la machine de GitHub. Les dépendances sont restaurées depuis le cache (`vendor/`, `node_modules/`) : Composer et npm ne tournent que si le fichier lock change. Les caches de PHP-CS-Fixer et PHPStan sont aussi conservés d'un run à l'autre.

| Fichier                         | Rôle                                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `.github/actions/setup-api`     | PHP, dépendances Composer, caches des outils                                                          |
| `.github/actions/setup-node`    | Node (version de `.nvmrc`), `node_modules` d'un dossier (`apps/web` ou la racine)                     |
| `.github/actions/setup-docker`  | construit les images de `compose.dev.yaml`, avec le cache de GitHub Actions                           |
| `.github/actions/docker-mirror` | tire les images de Docker Hub par sa copie `mirror.gcr.io` : Docker Hub limite les machines partagées |
| `.github/actions/quality-gate`  | écrit le rapport qualité, et échoue si un job n'a pas réussi                                          |
| `apps/api/bin/qa`               | lance les contrôles de l'API en parallèle, publie leurs résultats en CI                               |
| `apps/web/scripts/qa.ts`        | lance les contrôles du front en parallèle, publie leurs résultats en CI                               |
| `docker/qa.mjs`                 | démarre la stack de dev, vérifie chaque service, lance les parcours, publie les résultats             |
| `docker/qa-production.mjs`      | démarre l'image de production à part, la vérifie (parcours, Lighthouse), l'efface                     |
| `scripts/qa.mjs`                | lance les contrôles des scripts du dépôt en parallèle, publie leurs résultats en CI                   |
| `scripts/checks.mjs`            | outils communs aux scripts de contrôle du dépôt : lancer un contrôle, publier les résultats           |

Les actions (`actions/checkout`…) sont épinglées par l'empreinte de leur commit, la version en commentaire : un tag déplacé ne change pas ce qui tourne. Chaque checkout oublie son jeton (`persist-credentials: false`) et le workflow n'a que le droit de lire le dépôt. Dependabot (`.github/dependabot.yml`) propose chaque semaine les mises à jour des actions, des images Docker, de Composer et de npm, avec un message au format des commits. Les versions de Node, PHP et PostgreSQL se changent à la main, avec la CI, la doc et les données (une version majeure de PostgreSQL ne lit pas les données de la précédente) : pour elles, Dependabot n'apporte que les nouvelles constructions de la version en place. Il ne touche pas non plus à l'image du projet, `judoka104/pokedex`, publiée à la main.

Le check `CI` est obligatoire pour merger une PR vers `main` et vers les branches `day-*` (règle de branche GitHub).
