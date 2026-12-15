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
├── docker/                   images et configuration Apache, PHP, PostgreSQL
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
