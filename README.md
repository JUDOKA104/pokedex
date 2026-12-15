# Pokédex

Un Pokédex complet : tous les Pokémon importés depuis [PokéAPI](https://pokeapi.co), une fiche par Pokémon et une équipe de six à composer et enregistrer.

Projet fil rouge de la formation « Révisions JavaScript, PHP, Git et Docker » (IPSSI, décembre 2026), poussé plus loin que le sujet de départ.

## Stack

| Couche          | Techno                                           | Dossier         |
| --------------- | ------------------------------------------------ | --------------- |
| Front           | React 19, TypeScript, Vite                       | `apps/web`      |
| API             | Symfony 8.2 (PHP 8.5), Doctrine ORM             | `apps/api`      |
| Base de données | PostgreSQL                                       | `database`      |
| Serveur web     | Apache (image `php:apache`)                      | `docker`        |
| Données         | Import PokéAPI (commande Symfony)                | `apps/api`      |

L'architecture et ses choix sont décrits dans [docs/architecture.md](docs/architecture.md). Les conventions Git et de code sont dans [docs/conventions.md](docs/conventions.md).

## Démarrer en local (sans Docker)

Prérequis : PHP 8.5+ avec `pdo_pgsql`, Composer 2, Node 24 LTS.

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
```

La stack Docker (PostgreSQL, Apache, import PokéAPI) arrive avec le jalon `day-1`.

## Crédits

Design adapté du Pokédex de Ricardo Schiniegoski (licence CC BY 4.0), fourni par la formation (voir `docs/design`). Données et images : PokéAPI. Pokémon est une marque de Nintendo, Game Freak et The Pokémon Company ; ce projet sert uniquement à l'apprentissage.
