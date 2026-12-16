# Pokédex

Un Pokédex complet, en français et en anglais : tous les Pokémon importés depuis [PokéAPI](https://pokeapi.co), une fiche par Pokémon, et des comptes pour composer, enregistrer et partager des équipes de six, protégés au besoin par une double authentification. Un comparateur met jusqu'à quatre Pokémon côte à côte, trois modes de rencontre (Pokémon sauvage, duel d'équipes, rencontre de dresseurs par QR code) jouent avec ces données, et l'application installée reste consultable hors ligne. Une page d'administration suit les comptes et les équipes partagées.

Projet fil rouge de la formation « Révisions JavaScript, PHP, Git et Docker » (IPSSI, décembre 2026), poussé plus loin que le sujet de départ.

## Stack

| Couche          | Techno                              | Dossier        |
| --------------- | ----------------------------------- | -------------- |
| Front           | React 19, TypeScript, Vite          | `apps/web`     |
| API             | Symfony 8.2 (PHP 8.5), Doctrine ORM | `apps/api`     |
| Base de données | PostgreSQL 18                       | `compose.yaml` |
| Serveur web     | Apache (image `php:8.5-apache`)     | `docker/`      |
| Données         | Import PokéAPI (commande Symfony)   | `apps/api`     |

L'architecture et ses choix sont décrits dans [docs/architecture.md](docs/architecture.md). Les conventions Git et de code sont dans [docs/conventions.md](docs/conventions.md).

## Lancer le Pokédex

Prérequis : Docker Desktop (ou Docker Engine avec Compose).

```bash
docker compose up --detach --wait   # télécharge l'image, puis démarre PostgreSQL et le site
```

Puis ouvrir http://localhost:8080 (`PORT=80` le sert sur http://localhost, si le port 80 est libre). Rien à régler : les mots de passe sont tirés au hasard au premier démarrage, et gardés dans un volume Docker. L'image [`judoka104/pokedex`](https://hub.docker.com/r/judoka104/pokedex) contient le site, l'API, les données et les médias ; `docker compose up --detach --wait --build` la construit depuis ce dépôt. `docker compose down` arrête le Pokédex (`--volumes` efface aussi la base).

Sur une machine de dev, `.env` fait de `docker compose` la stack de dev : ajouter `--file compose.yaml` pour lancer la production. Mise en ligne, sécurité et publication de l'image : voir [docs/architecture.md](docs/architecture.md#production).

Pour ouvrir l'administration (`/fr/admin`) à un compte déjà créé : `docker compose run --rm app console app:user:admin email` (`--revoke` retire le rôle ; en dev, `docker compose exec api php bin/console app:user:admin email`).

## Développer avec Docker

Prérequis : Docker Desktop (ou Docker Engine avec Compose), et Node 24 pour les scripts de `docker/`.

```bash
node docker/init-env.mjs             # une seule fois : crée .env avec des identifiants aléatoires
docker compose up --detach --wait   # construit les images, puis démarre PostgreSQL, l'API et le front
docker compose exec api php bin/console pokeapi:import   # remplit la base depuis PokéAPI (une trentaine de secondes)
npm install && node media/build.mjs  # images en AVIF et WebP, GIF animés et cris : servis par le site (4 min la première fois)
docker compose exec api php bin/console pokedex:export   # garde le tout dans apps/api/data/pokedex.gz
node docker/qa.mjs                   # démarre la stack si besoin, vérifie chaque service et lance les parcours
node docker/qa-production.mjs        # construit l'image de production, puis la vérifie à part (Lighthouse compris)
docker compose down                  # arrête la stack (ajouter --volumes pour vider la base)
```

`.env` nomme `compose.dev.yaml` : sur cette machine, `docker compose` veut dire la stack de dev.

L'import copie les 1 025 espèces et leurs 1 351 formes (régionales, Méga-Évolutions, Gigamax…), avec leurs textes en français et en anglais, types, talents (cachés compris), statistiques, capacités, évolutions, images (sprites animés compris) et cris. Le relancer ne réécrit que ce qui a changé ; `--limit=151` s'arrête aux 151 premières espèces. Le schéma est décrit dans [docs/architecture.md](docs/architecture.md#données).

`node media/build.mjs` télécharge chaque image et chaque cri une fois, les convertit et les enregistre : l'API renvoie alors nos adresses (`/media/…`) au lieu de celles de GitHub. Les téléchargements restent dans `.cache/media` : une nouvelle passe ne traite que ce qui a changé. Tant qu'une image n'est pas traitée, l'API renvoie sa source. Avec l'archive de `pokedex:export`, une base vide se remplit seule au démarrage de l'API, sans PokéAPI ([détails](docs/architecture.md#archive)).

| Service               | Adresse                                                          |
| --------------------- | ---------------------------------------------------------------- |
| Front (Vite)          | http://localhost:5173 (`PORT=80` dans `.env` : http://localhost) |
| API (Apache, Symfony) | http://localhost:8080/api/pokedex                                |
| PostgreSQL            | `localhost:5433`, base `pokedex`, identifiants dans `.env`       |

Aucun identifiant n'est versionné : `.env` est ignoré par Git, et `.env.example` liste les réglages attendus. Pour repartir d'identifiants neufs, supprimer `.env` et le volume de la base (`docker compose down --volumes`), puis relancer `node docker/init-env.mjs`.

Les routes de l'API, les comptes et leur sécurité sont décrits dans [docs/architecture.md](docs/architecture.md#api).

Le code de `apps/` est monté dans les conteneurs : une modification s'applique sans reconstruire les images. Les dépendances sont installées dans les images, et mises à jour au démarrage si un fichier lock a changé. Les migrations Doctrine sont jouées à chaque démarrage de l'API.

## Démarrer en local (sans Docker)

Prérequis : PHP 8.5+ avec `pdo_pgsql`, Composer 2, Node 24 LTS. Pour joindre une base, définir `DATABASE_URL` dans `apps/api/.env.local` (ignoré par Git).

Les tests de l'API tournent sur PostgreSQL, dans une base `<nom>_test` créée et migrée à leur lancement. Sans `DATABASE_URL`, ils prennent celle de la stack Docker (`localhost:5433`, identifiants du `.env` racine) : il suffit qu'elle soit démarrée.

```bash
# API
cd apps/api
composer install
php bin/qa           # style, analyse statique et tests, en parallèle (ou : composer qa)
php bin/qa --fix     # corrige le style, puis lance les contrôles

# Front
cd apps/web
npm install
npm run dev          # http://localhost:5173
npm run qa           # format, lint, tests et build (types compris), en parallèle

# Scripts du dépôt (docker/, media/, scripts/, .github/), depuis la racine
npm install
npm run qa           # format (aussi YAML et Markdown), lint et tests, en parallèle
npm run format       # corrige le format
```

## Crédits

Design adapté du Pokédex de Ricardo Schiniegoski (licence CC BY 4.0), fourni par la formation (voir `docs/design`). Données et images : PokéAPI. Pokémon est une marque de Nintendo, Game Freak et The Pokémon Company ; ce projet sert uniquement à l'apprentissage.
