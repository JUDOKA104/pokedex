# Architecture

## Vue d'ensemble

```
Navigateur ──► Apache ──┬─► /         fichiers du front React (build Vite)
                        └─► /api/*    Symfony (public/index.php) ──► PostgreSQL
                                                                      ▲
                     commande pokeapi:import ── PokéAPI ──────────────┘
```

- Le front ne parle qu'à notre API, jamais directement à PokéAPI.
- PokéAPI n'est appelée qu'une fois, par la commande d'import, qui remplit PostgreSQL. L'application reste rapide et fonctionne même si PokéAPI est indisponible.
- En dev, Vite sert le front sur le port 5173 et redirige `/api` vers l'API (voir `apps/web/vite.config.ts`).

## Stack Docker (dev)

```
localhost:5173 ──► web (node:24, Vite) ──/api──► api (php:8.5-apache, Symfony) ──► database (postgres:18)
                                    localhost:8080 ──┘                  localhost:5433 ──┘
```

| Service    | Image                                       | Rôle                                                                                          |
| ---------- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `database` | `postgres:18-alpine`                        | données, dans le volume `database-data`                                                       |
| `api`      | `docker/api` (PHP 8.5, Apache, `pdo_pgsql`) | contient les dépendances de `composer.lock`, joue les migrations, puis sert `apps/api/public` |
| `web`      | `docker/web` (Node 24)                      | contient les dépendances de `package-lock.json`, puis lance Vite                              |

- Le code est monté depuis `apps/`. `vendor/`, `var/` et `node_modules/` restent dans des volumes Docker : plus rapide qu'un dossier monté, et séparé des dépendances installées sur la machine.
- Les dépendances sont installées dans les images : un volume neuf en reçoit une copie, sans rien télécharger au démarrage. Si un fichier lock change, le démarrage les met à jour ; la couche de l'image n'est reconstruite que dans ce cas (et la CI la garde en cache).
- Les réglages de la stack (identifiants PostgreSQL, `APP_SECRET`) viennent de `.env` à la racine, ignoré par Git et généré par `node docker/init-env.mjs` à partir de `.env.example`. `compose.yaml` refuse de démarrer s'il en manque un, et construit le `DATABASE_URL` de l'API à partir des mêmes valeurs.
- Chaque service a un healthcheck : `docker compose up --wait` rend la main quand tout répond.
- `node docker/qa.mjs` démarre la stack et vérifie l'API, la connexion à PostgreSQL et le front (page et proxy `/api`). La CI lance la même commande.
- L'image de production (Apache qui sert aussi le build du front) arrive avec le jalon `day-3`.

## Données

Le schéma suit PokéAPI : une **espèce** (`species`) est une entrée du Pokédex, un **Pokémon** (`pokemon`) en est une forme jouable. Florizarre est une espèce ; Florizarre, Méga-Florizarre et Florizarre Gigamax sont trois Pokémon de cette espèce. Le Pokédex liste les formes par défaut (`form_kind = 'default'`), la fiche montre toutes les formes.

```
species ─┬─< pokemon ─┬─< pokemon_ability >── ability
         │            ├─< pokemon_move >───── move ──► type
         │            └──► type (type principal, type secondaire)
         ├─< species_egg_group >── egg_group
         └─< evolution >── species        (objet, objet tenu, capacité connue ──► item, move)

type ─< type_efficacy >── type
```

`─<` : une ligne à gauche, plusieurs à droite. `──►` : clé étrangère.

| Table               | Lignes | Contenu                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `species`           | 1 025  | numéro national, nom, catégorie et description en français, génération, couleur, courbe d'expérience, taux de capture, part de femelles (en huitièmes, vide si asexué), bonheur de départ, cycles d'éclosion, bébé, légendaire, fabuleux, chaîne d'évolution                                                                |
| `pokemon`           | 1 351  | une forme : nom et nom de forme en français, nature (`default`, `regional`, `mega`, `gigantamax`, `other`), forme de combat seulement, taille (dm), poids (hg), expérience de base, statistiques de base (`stat_*`), points d'effort donnés (`effort_*`), types, images (`sprite_*`), cris, jeu d'où viennent ses capacités |
| `type`              | 18     | nom français, icône                                                                                                                                                                                                                                                                                                         |
| `type_efficacy`     | 324    | dégâts d'un type d'attaque contre un type de défense, en % : 0, 50, 100 ou 200                                                                                                                                                                                                                                              |
| `ability`           | 314    | nom et description                                                                                                                                                                                                                                                                                                          |
| `pokemon_ability`   | 2 947  | talents d'une forme, par emplacement : 1 et 2, 3 pour le talent caché                                                                                                                                                                                                                                                       |
| `move`              | 789    | nom, description, type, catégorie (physique, spéciale, statut), puissance, précision, PP, priorité, génération                                                                                                                                                                                                              |
| `pokemon_move`      | 76 298 | capacités d'une forme : méthode (niveau, CT, œuf, donneur de capacités, autre) et niveau                                                                                                                                                                                                                                    |
| `evolution`         | 641    | une façon d'évoluer : déclencheur, niveau, objet, objet tenu, capacité connue ; les conditions rares (moment de la journée, bonheur, région, forme…) dans `conditions`, en `jsonb`                                                                                                                                          |
| `item`              | 50     | objets qui servent à évoluer : nom, image                                                                                                                                                                                                                                                                                   |
| `egg_group`         | 15     | groupes d'œufs                                                                                                                                                                                                                                                                                                              |
| `species_egg_group` | 1 304  | groupes d'œufs de chaque espèce                                                                                                                                                                                                                                                                                             |

Choix du schéma :

- **Identifiants de PokéAPI**, en `smallint` : le numéro national pour une espèce et sa forme par défaut, à partir de 10001 pour les autres formes. Relancer l'import met chaque ligne à jour au lieu d'en créer une autre.
- **Une colonne par valeur** quand on trie ou filtre dessus (statistiques, types, mesures) ; `jsonb` seulement pour les conditions d'évolution, une trentaine de champs presque toujours vides.
- **La base garde ses données cohérentes** : clés étrangères partout, contraintes `CHECK` sur les valeurs fermées (nature de forme, catégorie, méthode, facteur de dégâts, emplacement, part de femelles), suppression en cascade des liens d'une ligne supprimée.
- **Index** : clés primaires, slugs uniques, clés étrangères. Rien sur les noms : avec 1 351 lignes, un parcours complet prend moins d'une milliseconde. Un index `pg_trgm` viendra avec la recherche s'il sert.
- **Les capacités d'un seul jeu par forme** : Écarlate et Violet, sinon le jeu le plus récent où elle apprend des capacités (dans l'ordre de sortie, pas par identifiant : PokéAPI numérote certains vieux jeux après les nouveaux). Tous les jeux donneraient dix fois plus de lignes, pour des listes presque identiques.
- **Textes en français**, en anglais si PokéAPI n'a pas de traduction ; descriptions du jeu le plus récent, sur une seule ligne.

Images (colonnes `sprite_*`) : illustration officielle et son chromatique, modèle 3D de Pokémon HOME et son chromatique, sprite pixel, et **sprites animés** de Pokémon Showdown : GIF de face et de dos, normaux et chromatiques. 1 011 formes par défaut sur 1 025 en ont un : de quoi afficher un Pokémon qui bouge, de face dans sa fiche et de dos en combat. Les fichiers restent chez PokéAPI (dépôt GitHub `PokeAPI/sprites`) : la base n'en garde que l'adresse.

Hors du périmètre, volontairement : lieux de capture, natures, baies, catalogue complet des objets, objets tenus par les Pokémon sauvages, numéros des Pokédex régionaux, concours, forme du corps et habitat. Aucun écran prévu ne s'en sert ; une table de plus et une étape d'import suffiront le jour où ce sera le cas.

### Import

`php bin/console pokeapi:import` (`--limit=151` pour s'arrêter aux 151 premières espèces) :

1. lit la liste des espèces et des jeux ;
2. télécharge en quatre vagues, chacune ayant besoin des identifiants trouvés par les précédentes : espèces et jeux, puis formes et chaînes d'évolution, puis noms des formes, talents, capacités, objets et groupes d'œufs, puis types. Chaque vague lance toutes ses requêtes ensemble, 24 à la fois ;
3. enregistre tout dans une seule transaction. Les lignes sont chargées par `COPY` dans des tables temporaires (sans index ni clé étrangère à vérifier), puis fusionnées en une requête par table : seules les lignes nouvelles ou changées sont écrites, les liens disparus sont supprimés.

Le premier import prend une quinzaine de secondes, presque toutes passées à attendre PokéAPI (environ 5 500 requêtes). Le relancer sur des données identiques n'écrit rien. La base pèse 19 Mo.

Une réponse dont la forme a changé arrête l'import avec la ressource et le champ en cause (`PokéAPI pokemon/25: expected an integer at "height".`), plutôt que d'enregistrer des données fausses. Les erreurs réseau passagères sont retentées (trois fois).

## Arborescence

```
pokedex/
├── apps/
│   ├── api/                  API Symfony
│   │   ├── config/           configuration des bundles, routes (préfixe /api)
│   │   ├── src/
│   │   │   ├── Command/      commandes console (import PokéAPI)
│   │   │   ├── Controller/   un contrôleur par ressource, réponses JSON
│   │   │   ├── Dto/          objets de sortie de l'API
│   │   │   ├── Entity/       entités Doctrine (lecture seule : seul l'import écrit)
│   │   │   ├── Enum/         valeurs fermées : nature de forme, catégorie de capacité, méthode d'apprentissage
│   │   │   ├── Migrations/   schéma de la base, versionné (Doctrine Migrations)
│   │   │   ├── Repository/   requêtes en base
│   │   │   └── Service/      logique métier
│   │   │       ├── Import/   import du Pokédex : lecture par vagues, écriture en base
│   │   │       └── PokeApi/  client PokéAPI, lecture de ses réponses (Mapper/) en objets typés (Record/)
│   │   └── tests/            PHPUnit, même arborescence que src/
│   │       └── Fixtures/     réponses PokéAPI réduites, servies aux tests à la place du réseau
│   └── web/                  front React
│       └── src/
│           ├── app/          point d'entrée, routes, providers
│           ├── features/     une fonctionnalité par dossier (pokedex, team…)
│           ├── shared/       composants, hooks et client API réutilisables
│           ├── styles/       styles globaux et variables de design
│           └── test/         configuration des tests
├── docker/
│   ├── api/                  image de dev de l'API : PHP, Apache, point d'entrée
│   ├── web/                  image de dev du front : Node, Vite
│   ├── init-env.mjs          génère .env (identifiants aléatoires)
│   └── qa.mjs                vérification de la stack
├── docs/                     architecture, conventions, design d'origine
├── scripts/                  contrôles des scripts du dépôt (hors apps/), et leurs outils communs
├── compose.yaml              la stack complète
└── package.json              outils des scripts du dépôt : Prettier, oxlint, node:test
```

Les dossiers apparaissent au fil des fonctionnalités : un dossier vide n'est pas créé à l'avance.

## Choix techniques

| Choix                                   | Pourquoi                                                                                                                          |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo `apps/api` + `apps/web`        | Un seul dépôt, une seule PR pour une fonctionnalité qui touche l'API et le front.                                                 |
| Symfony                                 | Framework PHP standard en entreprise. Doctrine gère le schéma et les migrations, HttpClient l'import.                             |
| React + TypeScript                      | Les types détectent les erreurs avant l'exécution, et décrivent les données de l'API.                                             |
| PostgreSQL                              | Base relationnelle solide : contraintes, `jsonb` pour les données PokéAPI variables, `COPY` pour l'import, recherche plein texte. |
| Apache sert le front et l'API           | Une seule image en production, une seule origine : pas de CORS à gérer.                                                           |
| Import en base plutôt que proxy PokéAPI | PokéAPI limite les appels. On importe une fois, on sert vite ensuite.                                                             |

## Qualité

| Outil                        | API                                                        | Front                         | Scripts du dépôt                    |
| ---------------------------- | ---------------------------------------------------------- | ----------------------------- | ----------------------------------- |
| Style                        | PHP-CS-Fixer (règles Symfony + risky)                      | Prettier                      | Prettier (aussi YAML et Markdown)   |
| Analyse statique             | PHPStan niveau max                                         | TypeScript strict, oxlint     | oxlint                              |
| Tests                        | PHPUnit, sur PostgreSQL (une transaction annulée par test) | Vitest + Testing Library      | `node:test`, à côté du script testé |
| Tout d'un coup, en parallèle | `php bin/qa`, dans `apps/api`                              | `npm run qa`, dans `apps/web` | `npm run qa`, à la racine           |

Le front et les scripts du dépôt partagent le même style : `.prettierrc.json` et `.nvmrc` sont à la racine. La stack Docker se vérifie avec `node docker/qa.mjs`, depuis la racine.
