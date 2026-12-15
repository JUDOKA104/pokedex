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

| Service | Image | Rôle |
| --- | --- | --- |
| `database` | `postgres:18-alpine` | données, dans le volume `database-data` |
| `api` | `docker/api` (PHP 8.5, Apache, `pdo_pgsql`) | contient les dépendances de `composer.lock`, joue les migrations, puis sert `apps/api/public` |
| `web` | `docker/web` (Node 24) | contient les dépendances de `package-lock.json`, puis lance Vite |

- Le code est monté depuis `apps/`. `vendor/`, `var/` et `node_modules/` restent dans des volumes Docker : plus rapide qu'un dossier monté, et séparé des dépendances installées sur la machine.
- Les dépendances sont installées dans les images : un volume neuf en reçoit une copie, sans rien télécharger au démarrage. Si un fichier lock change, le démarrage les met à jour ; la couche de l'image n'est reconstruite que dans ce cas (et la CI la garde en cache).
- Les réglages de la stack (identifiants PostgreSQL, `APP_SECRET`) viennent de `.env` à la racine, ignoré par Git et généré par `node docker/init-env.mjs` à partir de `.env.example`. `compose.yaml` refuse de démarrer s'il en manque un, et construit le `DATABASE_URL` de l'API à partir des mêmes valeurs.
- Chaque service a un healthcheck : `docker compose up --wait` rend la main quand tout répond.
- `node docker/qa.mjs` démarre la stack et vérifie l'API, la connexion à PostgreSQL et le front (page et proxy `/api`). La CI lance la même commande.
- L'image de production (Apache qui sert aussi le build du front) arrive avec le jalon `day-3`.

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
│   │   │   ├── Entity/       entités Doctrine
│   │   │   ├── Migrations/   schéma de la base, versionné (Doctrine Migrations)
│   │   │   ├── Repository/   requêtes en base
│   │   │   └── Service/      logique métier (règles d'équipe, import…)
│   │   └── tests/            PHPUnit, même arborescence que src/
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
└── compose.yaml              la stack complète
```

Les dossiers apparaissent au fil des fonctionnalités : un dossier vide n'est pas créé à l'avance.

## Choix techniques

| Choix | Pourquoi |
| --- | --- |
| Monorepo `apps/api` + `apps/web` | Un seul dépôt, une seule PR pour une fonctionnalité qui touche l'API et le front. |
| Symfony | Framework PHP standard en entreprise. Doctrine gère le schéma et les migrations, HttpClient l'import. |
| React + TypeScript | Les types détectent les erreurs avant l'exécution, et décrivent les données de l'API. |
| PostgreSQL | Base relationnelle solide, recherche plein texte, types `jsonb` pour les données PokéAPI variables. |
| Apache sert le front et l'API | Une seule image en production, une seule origine : pas de CORS à gérer. |
| Import en base plutôt que proxy PokéAPI | PokéAPI limite les appels. On importe une fois, on sert vite ensuite. |

## Qualité

| Outil | API | Front |
| --- | --- | --- |
| Style | PHP-CS-Fixer (règles Symfony + risky) | Prettier |
| Analyse statique | PHPStan niveau max | TypeScript strict, oxlint |
| Tests | PHPUnit | Vitest + Testing Library |
| Tout d'un coup, en parallèle | `php bin/qa` | `npm run qa` |

La stack Docker se vérifie avec `node docker/qa.mjs`, depuis la racine.
