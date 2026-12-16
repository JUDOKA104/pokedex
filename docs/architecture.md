# Architecture

## Vue d'ensemble

```
Navigateur ──► Apache ──┬─► /         fichiers du front React (build Vite)
                        ├─► /media/*  images et cris, traités par media/build.mjs
                        └─► /api/*    Symfony (public/index.php) ──► PostgreSQL
                                                                      ▲
                     commande pokeapi:import ── PokéAPI ──────────────┘
```

- Le front ne parle qu'à notre API, jamais directement à PokéAPI. Il est servi par la même adresse : pas de CORS, et des cookies de session limités au site.
- PokéAPI n'est appelée qu'une fois, par la commande d'import, qui remplit PostgreSQL. L'application reste rapide et fonctionne même si PokéAPI est indisponible.
- Les images et les cris sont servis par le site lui-même, une fois traités (voir [Médias](#médias)) : aucune requête vers un tiers.
- En dev, Vite sert le front sur le port 5173 (`PORT` dans `.env` le change : `80` donne http://localhost) et redirige `/api` et `/media` vers Apache (voir `apps/web/vite.config.ts`). En production, Apache sert les trois (voir [Production](#production)).

## Stack Docker (dev)

```
localhost:5173 ──► web (node:24, Vite) ──/api──► api (php:8.5-apache, Symfony) ──► database (postgres:18)
                                    localhost:8080 ──┘                  localhost:5433 ──┘
```

| Service    | Image                                           | Rôle                                                                                          |
| ---------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `database` | `postgres:18-alpine`                            | données, dans le volume `database-data`                                                       |
| `api`      | `docker/dev/api` (PHP 8.5, Apache, `pdo_pgsql`) | contient les dépendances de `composer.lock`, joue les migrations, puis sert `apps/api/public` |
| `web`      | `docker/dev/web` (Node 24)                      | contient les dépendances de `package-lock.json`, puis lance Vite                              |

- Le code est monté depuis `apps/`. `vendor/`, `var/` et `node_modules/` restent dans des volumes Docker : plus rapide qu'un dossier monté, et séparé des dépendances installées sur la machine.
- Les dépendances sont installées dans les images : un volume neuf en reçoit une copie, sans rien télécharger au démarrage. Si un fichier lock change, le démarrage les met à jour ; la couche de l'image n'est reconstruite que dans ce cas (et la CI la garde en cache).
- Apache compresse le JSON de l'API (Brotli, gzip sinon) : l'index du Pokédex passe de 500 Ko à 55 Ko.
- Elle est décrite par `compose.dev.yaml`. Ses réglages (identifiants PostgreSQL, `APP_SECRET`) viennent de `.env` à la racine, ignoré par Git et généré par `node docker/init-env.mjs` à partir de `.env.example`. `.env` nomme aussi ce fichier (`COMPOSE_FILE`) : sur une machine de dev, `docker compose` veut dire cette stack. `compose.dev.yaml` refuse de démarrer s'il manque un réglage, et construit le `DATABASE_URL` de l'API à partir des mêmes valeurs. Relancer `node docker/init-env.mjs` ajoute à un `.env` existant les réglages apparus depuis, sans toucher aux autres.
- Chaque service a un healthcheck : `docker compose up --wait` rend la main quand tout répond.
- `node docker/qa.mjs` démarre la stack et vérifie l'API, la connexion à PostgreSQL et le front (page et proxy `/api`), puis lance les parcours dans le navigateur (voir [Qualité](#qualité)). Une base vide est d'abord importée depuis PokéAPI. La CI lance la même commande.

## Production

```
localhost:8080 ──► app (judoka104/pokedex : Apache, front compilé, Symfony, données, médias) ──► database (postgres:18)
                                        ▲                                                         ▲
                                        └──────── secrets (volume, lisible par root seulement) ───┘
```

`compose.yaml` lance le Pokédex sans aucun réglage : `docker compose up --detach --wait`, puis http://localhost:8080. L'image vient de Docker Hub ; `--build` la construit depuis le dépôt.

| Service    | Image                   | Rôle                                                                                                           |
| ---------- | ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `secrets`  | `busybox`               | au premier démarrage, tire au hasard les trois mots de passe de la base et le secret de Symfony, puis s'arrête |
| `database` | `postgres:18-alpine`    | données, dans le volume `database-data` ; aucun port ouvert vers l'extérieur                                   |
| `app`      | `judoka104/pokedex:1.0` | joue les migrations, remplit une base vide, puis Apache sert le front, `/media` et `/api` sur le port 8080     |

- **Une seule image** (`docker/prod/Dockerfile`, en plusieurs étapes) : le front compilé par Vite, l'API sans ses outils de dev (classes listées une fois, `.env` compilé, cache préchauffé), et ce que la machine qui construit a produit : l'archive `apps/api/data/pokedex.gz` et les médias de `apps/api/public/media`. Une base vide se remplit depuis l'archive, sans PokéAPI. Sans archive (un clone neuf, la CI), l'image importe le Pokédex depuis PokéAPI à son premier démarrage (une quarantaine de secondes) et les images viennent de GitHub.
- **Aucun secret dans le dépôt ni dans l'image** : le service `secrets` les écrit dans un volume, lisibles par root seulement. Le mot de passe du superutilisateur a son propre volume, que seule la base monte : même root dans `app` ne peut pas le lire. `docker compose down` les garde ; `down --volumes` efface la base et les secrets ensemble.
- **Trois rôles PostgreSQL** : le superutilisateur `postgres` ne sert qu'à créer la base, à son premier démarrage (script `configs: database-owner` de `compose.yaml`), et n'est jamais accepté par le réseau. Le mot de passe du propriétaire ne passe par aucune ligne de commande, et PostgreSQL démarre sans lui dans son environnement. Son propriétaire, `pokedex`, n'est pas superutilisateur : il joue les migrations et l'import au démarrage, et crée le rôle de l'API. Ensuite, PHP se connecte avec `pokedex_app` (`bin/console database:app-role`), qui lit le Pokédex et n'écrit que les comptes, les équipes, les sessions, les navigateurs mémorisés et les compteurs des limites. Il ne peut ni vider une table, ni changer le schéma, et une requête est coupée au bout de 10 secondes. Le point d'entrée lit les secrets en root ; PHP tourne en `www-data`, qui ne peut pas lire le mot de passe du propriétaire. Une base créée avant ce découpage garde `pokedex` comme superutilisateur, ce que `database:app-role` signale à chaque démarrage : `docker compose down --volumes` la recrée.
- **Droits réduits** : le conteneur `app` perd toutes les capacités Linux sauf changer d'utilisateur, aucun processus ne peut en regagner (`no-new-privileges`), et le code comme le conteneur compilé de Symfony appartiennent à root : `www-data` n'écrit que dans les pools de cache et les journaux. Les pools sont du code PHP : ils sont vidés à chaque démarrage, avant les commandes du propriétaire, pour qu'un fichier glissé là ne tourne jamais avec ses droits. PHP n'a ni envoi de fichier, ni ouverture d'URL comme fichier, ni fonction qui lance une commande (`exec`, `proc_open`…).
- **Pages servies par Symfony** : Apache sert les fichiers qui existent (build, médias) et envoie le reste à Symfony. Pour une adresse du front, Symfony renvoie la page de Vite avec son titre, sa description, sa langue, ses liens `canonical` et `hreflang` et son aperçu de partage (Open Graph : nom, numéro, catégorie, texte et illustration d'un Pokémon). Une adresse qui ne montre rien répond 404, et les pages privées (compte, équipe, connexion) portent `noindex`. `/sitemap.xml` liste chaque page publique dans les deux langues ; `robots.txt` le donne aux moteurs de recherche sans rien lister d'autre : une liste de chemins interdits serait une carte pour un attaquant, et ce qui ne doit pas être indexé le dit lui-même (`noindex`). Le front ne change pas : React prend la page en main comme avant.
- **En-têtes de sécurité** : Symfony pose ceux de tout ce qu'il sert, choisis par la route (une page, ou l'API avec `X-Robots-Tag: noindex`) ; Apache pose ceux des fichiers qu'il sert lui-même, jamais par-dessus une réponse de Symfony. Une adresse écrite autrement (`/%61pi/`) garde donc les en-têtes de l'API.
- **Cache** : les fichiers du build et des médias ont un nom qui change avec leur contenu, gardés un an ; la page est revalidée à chaque visite. Les réponses de l'API gardées par le navigateur portent l'empreinte de son code (`?v=…`, calculée à la construction) : après une mise à jour, le nouveau front ne reçoit jamais une réponse de l'ancienne API.
- **Journaux** : une ligne JSON par requête sur la sortie du conteneur (date, adresse IP, méthode, chemin sans paramètres, statut, taille, durée), comme le dit la politique de confidentialité ; les erreurs de Symfony en JSON sur la sortie d'erreur. `docker compose logs app` les montre.
- **En ligne** : le site attend un proxy HTTPS devant lui. Le cookie de session est réservé à HTTPS (préfixe `__Host-`), sauf sur `localhost`, que les navigateurs traitent comme sûr. Trois réglages, dans un fichier `.env` à côté de `compose.yaml` ou dans l'environnement :

    | Variable          | Exemple                          | Rôle                                                                                                                                                                                                                                                                                      |
    | ----------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | `SITE_URL`        | `https://pokedex.example`        | l'adresse publique, dans les liens des pages, le sitemap, `robots.txt` et `security.txt` ; jamais l'en-tête `Host` d'une requête, que le client choisit                                                                                                                                   |
    | `TRUSTED_HOSTS`   | `^pokedex\.example$,^localhost$` | les noms auxquels le site répond (`localhost` : son healthcheck) ; tout autre `Host` reçoit un `400`                                                                                                                                                                                      |
    | `TRUSTED_PROXIES` | `172.18.0.0/16`                  | l'adresse du proxy, et elle seule : l'API voit alors l'adresse du visiteur (limites de tentatives) et HTTPS. Vide derrière un proxy, tous les visiteurs partagent les mêmes limites ; trop large (`0.0.0.0/0`), un client choisit son adresse en `X-Forwarded-For` et échappe aux limites |

    `PORT` change le port (8080 par défaut) : `PORT=80` donne http://localhost, sans port dans les liens des pages.

- `node docker/qa-production.mjs` construit l'image, démarre une stack à part (projet `pokedex-qa`, port 8090), vérifie les pages (titre, 404, sitemap) et leurs en-têtes, l'API, les droits du rôle `pokedex_app` (et que `postgres` est le seul superutilisateur) et ceux des secrets, rejoue les attaques de la section [Sécurité](#sécurité), lance les parcours dans le navigateur puis Lighthouse, et l'efface. La CI lance la même commande, sur les PR vers `main` et sur `main`.

### Publier l'image

L'image publiée embarque l'archive et les médias de la machine qui la construit : les produire d'abord (voir le README). Elle est construite pour les processeurs Intel et ARM (Mac Apple Silicon) :

```bash
docker login
docker buildx bake --file compose.yaml --set app.platform=linux/amd64 --set app.platform=linux/arm64 --set app.tags=judoka104/pokedex:1.0 --set app.tags=judoka104/pokedex:latest --push app
```

## Données

Le schéma suit PokéAPI : une **espèce** (`species`) est une entrée du Pokédex, un **Pokémon** (`pokemon`) en est une forme jouable. Florizarre est une espèce ; Florizarre, Méga-Florizarre et Florizarre Gigamax sont trois Pokémon de cette espèce. Le Pokédex liste les formes par défaut (`form_kind = 'default'`), la fiche montre toutes les formes.

```
species ─┬─< pokemon ─┬─< pokemon_ability >── ability
         │            ├─< pokemon_move >───── move ──► type
         │            ├──► type (type principal, type secondaire)
         │            └──► item, move (ce qui déclenche une forme de combat)
         ├─< species_egg_group >── egg_group
         └─< evolution >── species        (objet, objet tenu, capacité connue ──► item, move)

type ─< type_efficacy >── type

app_user ─< team ─< team_member ──► pokemon, species
```

`─<` : une ligne à gauche, plusieurs à droite. `──►` : clé étrangère.

| Table               | Lignes | Contenu                                                                                                                                                                                                                                                                                                                              |
| ------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `species`           | 1 025  | numéro national, génération, couleur, courbe d'expérience, taux de capture, part de femelles (en huitièmes, vide si asexué), bonheur de départ, cycles d'éclosion, bébé, légendaire, fabuleux, chaîne d'évolution                                                                                                                    |
| `pokemon`           | 1 351  | une forme : nature (`default`, `regional`, `mega`, `gigantamax`, `other`), forme de combat seulement, taille (dm), poids (hg), expérience de base, statistiques de base (`stat_*`), points d'effort donnés (`effort_*`), types, images (`sprite_*`), cris, jeu d'où viennent ses capacités, objet ou capacité qui déclenche la forme |
| `type`              | 18     | icône                                                                                                                                                                                                                                                                                                                                |
| `type_efficacy`     | 324    | dégâts d'un type d'attaque contre un type de défense, en % : 0, 50, 100 ou 200                                                                                                                                                                                                                                                       |
| `ability`           | 314    | slug                                                                                                                                                                                                                                                                                                                                 |
| `pokemon_ability`   | 2 947  | talents d'une forme, par emplacement : 1 et 2, 3 pour le talent caché                                                                                                                                                                                                                                                                |
| `move`              | 789    | type, catégorie (physique, spéciale, statut), puissance, précision, PP, priorité, génération                                                                                                                                                                                                                                         |
| `pokemon_move`      | 76 298 | capacités d'une forme : méthode (niveau, CT, œuf, donneur de capacités, autre) et niveau                                                                                                                                                                                                                                             |
| `evolution`         | 641    | une façon d'évoluer : déclencheur, niveau, objet, objet tenu, capacité connue ; les conditions rares (moment de la journée, bonheur, région, forme…) dans `conditions`, en `jsonb`                                                                                                                                                   |
| `item`              | 144    | objets qui servent à évoluer ou à déclencher une forme (Méga-Gemmes, orbes) : image                                                                                                                                                                                                                                                  |
| `egg_group`         | 15     | groupes d'œufs                                                                                                                                                                                                                                                                                                                       |
| `species_egg_group` | 1 304  | groupes d'œufs de chaque espèce                                                                                                                                                                                                                                                                                                      |

Les textes sont dans une table par entité, une ligne par langue du site (`fr`, `en`) : `species_translation` (nom, catégorie, description), `pokemon_translation` (nom, nom de forme), `type_translation`, `ability_translation` et `move_translation` (nom, description), `item_translation`, `egg_group_translation`. Ajouter une langue, c'est ajouter un cas à l'enum `App\Enum\Locale` et relancer l'import : ni migration, ni colonne de plus. `dataset` garde la date du dernier import qui a changé quelque chose : c'est la version des données, qui sert au cache HTTP.

Les comptes et leurs équipes :

| Table          | Contenu                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| `app_user`     | email (unique, en minuscules), empreinte Argon2id du mot de passe, rôles, langue, date de création         |
| `team`         | identifiant UUID v7, compte, nom (40 caractères), jeton de partage (128 bits aléatoires), dates            |
| `team_member`  | une place de l'équipe (1 à 6) : la forme choisie et son espèce, unique dans l'équipe                       |
| `user_session` | sessions PHP, en base : elles survivent au redémarrage du conteneur, et plusieurs conteneurs les partagent |
| `cache_items`  | compteurs des limites de débit (inscriptions, tentatives de connexion, mots de passe, écritures d'équipes) |

Choix du schéma :

- **Identifiants de PokéAPI**, en `smallint` : le numéro national pour une espèce et sa forme par défaut, à partir de 10001 pour les autres formes. Relancer l'import met chaque ligne à jour au lieu d'en créer une autre.
- **Une colonne par valeur** quand on trie ou filtre dessus (statistiques, types, mesures) ; `jsonb` seulement pour les conditions d'évolution, une trentaine de champs presque toujours vides.
- **La base garde ses données cohérentes** : clés étrangères partout, contraintes `CHECK` sur les valeurs fermées (nature de forme, catégorie, méthode, facteur de dégâts, emplacement, part de femelles), suppression en cascade des liens d'une ligne supprimée.
- **Index** : clés primaires, slugs uniques, clés étrangères. Rien sur les noms : avec 1 351 lignes, un parcours complet prend moins d'une milliseconde. Un index `pg_trgm` viendra avec la recherche s'il sert.
- **Les capacités d'un seul jeu par forme** : Écarlate et Violet, sinon le jeu le plus récent où elle apprend des capacités (dans l'ordre de sortie, pas par identifiant : PokéAPI numérote certains vieux jeux après les nouveaux). Tous les jeux donneraient dix fois plus de lignes, pour des listes presque identiques.
- **Textes en français et en anglais**, en anglais si PokéAPI n'a pas de traduction ; descriptions du jeu le plus récent, sur une seule ligne.
- **Les règles d'une équipe sont aussi dans la base** : six places au plus (`CHECK`), une espèce par équipe (index unique sur l'équipe et l'espèce). L'API les vérifie avant, pour répondre champ par champ.

Images (colonnes `sprite_*`) : illustration officielle et son chromatique, modèle 3D de Pokémon HOME et son chromatique, sprite pixel, et **sprites animés** de Pokémon Showdown : GIF de face et de dos, normaux et chromatiques. 1 011 formes par défaut sur 1 025 en ont un : de quoi afficher un Pokémon qui bouge, de face dans sa fiche et de dos en combat. La base garde l'adresse de chaque source chez PokéAPI ; les fichiers que le site sert sont faits à partir d'elles (voir [Médias](#médias)).

Hors du périmètre, volontairement : lieux de capture, natures, baies, catalogue complet des objets, objets tenus par les Pokémon sauvages, numéros des Pokédex régionaux, concours, forme du corps et habitat. Aucun écran prévu ne s'en sert ; une table de plus et une étape d'import suffiront le jour où ce sera le cas.

### Import

`php bin/console pokeapi:import` (`--limit=151` pour s'arrêter aux 151 premières espèces) :

1. lit la liste des espèces et des jeux ;
2. télécharge en quatre vagues, chacune ayant besoin des identifiants trouvés par les précédentes : espèces, jeux et liste des Méga-Gemmes, puis formes et chaînes d'évolution, puis noms des formes, talents, capacités, objets et groupes d'œufs, puis types. Chaque vague lance toutes ses requêtes ensemble, 24 à la fois ;
3. enregistre tout dans une seule transaction. Les lignes sont chargées par `COPY` dans des tables temporaires (sans index ni clé étrangère à vérifier), puis fusionnées en une requête par table : seules les lignes nouvelles ou changées sont écrites, les liens disparus sont supprimés.

Le premier import prend une trentaine de secondes, presque toutes passées à attendre PokéAPI (environ 5 500 requêtes). Le relancer sur des données identiques n'écrit rien, et ne change pas la version des données. La base pèse 24 Mo.

**Méga-Gemmes.** PokéAPI range les Méga-Gemmes dans une catégorie, mais ne les relie à aucune forme. Le texte de chaque gemme nomme son Pokémon (« Have Charizard hold it… »), et sa lettre donne la forme : Dracaufite X va à Méga-Dracaufeu X, Absolite Z à Méga-Absol Z. L'import relie ainsi les 96 Méga-Évolutions. Les trois autres déclencheurs sont nommés dans `FormTriggers` : la Gemme Rouge et la Gemme Bleue (Primo-Groudon et Primo-Kyogre, rangées par PokéAPI avec les objets de scénario) et Draco-Ascension (Méga-Rayquaza, sans gemme).

Une réponse dont la forme a changé arrête l'import avec la ressource et le champ en cause (`PokéAPI pokemon/25: expected an integer at "height".`), plutôt que d'enregistrer des données fausses. Les erreurs réseau passagères sont retentées (trois fois).

### Archive

`php bin/console pokedex:export` écrit tout le Pokédex (pas les comptes ni leurs équipes) dans `apps/api/data/pokedex.gz`, ignoré par Git : moins d'un mégaoctet, écrit en moins d'une seconde. `pokedex:load` le recharge sans PokéAPI, comme l'import : seules les lignes qui diffèrent sont écrites, et les équipes gardent leurs Pokémon. Une archive n'est chargée que par le schéma qui l'a écrite (la même dernière migration).

Au démarrage, l'API charge l'archive si elle existe et que le Pokédex est vide (`--if-empty`). C'est ce que fera l'image de production : elle porte l'archive et les médias, et le site est prêt en quelques secondes, sans réseau.

## Médias

`node media/build.mjs`, depuis la racine, avec la stack démarrée et le Pokédex importé :

1. demande la liste des sources à l'API (`bin/console media:sources`) : chaque image et chaque cri une seule fois, avec un nom lisible ;
2. télécharge chaque source une fois, dans `.cache/media` (ignoré par Git), en retentant les erreurs passagères ;
3. la convertit avec `sharp` (libvips) ;
4. écrit les fichiers dans `apps/api/public/media`, sous un nom qui contient une empreinte de leur contenu (`pikachu-artwork.thumb.3f9a1c2b0d.avif`) : Apache les sert avec un cache d'un an (`immutable`) ;
5. les enregistre dans la table `media_file` (`bin/console media:register`). PostgreSQL y lit l'adresse de chaque image en construisant le JSON (fonctions `media_path` et `media_image`), et renvoie la source d'origine pour un fichier pas encore traité.

| Sources                                               | Fichiers servis                                                      | Poids des sources → servi                                     |
| ----------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| 5 350 illustrations officielles et Pokémon HOME (PNG) | AVIF en 256 px pour les listes, et en taille réelle (512 px au plus) | 696 Mo → 116 Mo pour les deux tailles (Pikachu : 118 → 13 Ko) |
| 5 116 sprites animés de Showdown (GIF)                | gardés tels quels                                                    | 470 Mo                                                        |
| 1 411 sprites pixel, icônes de type, objets (PNG)     | WebP sans perte                                                      | 1,7 Mo → 1,2 Mo                                               |
| 2 024 cris (Ogg, MP3, WAV)                            | gardés tels quels                                                    | 29 Mo                                                         |

En tout, 19 251 fichiers et 620 Mo, contre 1,2 Go de sources. Les GIF animés restent tels quels : en WebP sans perte, ils ne perdaient que 7 %, pour la moitié du temps de conversion.

La première passe prend 4 minutes : 48 téléchargements à la fois, pendant que les conversions occupent chacune un processeur. Le temps passe surtout à encoder l'AVIF, réglé pour aller cinq fois plus vite que par défaut (`effort` 2) au prix de fichiers 2 % plus lourds. Une source dont le contenu en répète une autre (2 % de celles de PokéAPI) n'est convertie qu'une fois. Les passes suivantes prennent une dizaine de secondes.

Une partie des cris de PokéAPI sont des MP3, ou des WAV, sous l'extension `.ogg` : le script reconnaît le format à son contenu et sert chacun sous sa vraie extension, pour que les navigateurs le lisent.

Relancé, le script ne télécharge ni ne convertit ce qui n'a pas changé (cache par source et par réglage), et supprime les fichiers d'un traitement précédent qui ne servent plus, une fois la base passée aux nouveaux : l'API ne renvoie jamais l'adresse d'un fichier supprimé. Une source absente chez PokéAPI (404) est signalée ; une source qu'il n'a pas pu traiter le fait finir en erreur.

## API

Toutes les réponses sont en JSON ; les erreurs suivent la RFC 9457 (`application/problem+json`), avec un `code` stable que le front traduit (`email_taken`, `wrong_password`, `too_many_requests`…) et, pour une saisie refusée, la liste des champs en cause (`violations`). Le message n'est que celui de l'application : celui de Symfony (une route, un rôle manquant) reste sur le serveur. Une requête est ce que dit sa méthode : ni `_method` ni `X-HTTP-Method-Override` ne changent un `POST` en `DELETE`.

| Route                                                                  | Rôle                                                                                    |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /api/pokedex`                                                     | l'index : types et leurs noms, table des types, toutes les formes, leurs images         |
| `GET /api/{fr,en}/pokemon/{id}`                                        | la fiche d'une forme, dans une langue : talents, formes, évolutions, capacités, voisins |
| `POST /api/auth/register`, `login`, `logout`, `GET /api/auth/session`  | inscription (connecte aussi), connexion, déconnexion, compte connecté ou `null`         |
| `GET`, `PATCH`, `DELETE /api/account`                                  | le compte, sa langue, sa suppression (mot de passe demandé, équipes comprises)          |
| `PUT /api/account/email`, `PUT /api/account/password`                  | changement d'email ou de mot de passe, avec le mot de passe actuel                      |
| `GET /api/account/export`                                              | toutes les données du compte, en fichier JSON                                           |
| `POST`, `PUT`, `DELETE /api/account/two-factor`, `POST …/backup-codes` | double authentification : préparation, activation, désactivation, codes de secours      |
| `POST /api/account/sign-out-everywhere`                                | termine toutes les sessions et oublie tous les navigateurs mémorisés                    |
| `GET /api/admin/stats`, `accounts`, `shared-teams`, `journal`          | administration (`ROLE_ADMIN`) : chiffres, comptes, équipes partagées, journal           |
| `POST`, `PUT`, `DELETE /api/admin/accounts/{id}/…`, `DELETE …/{id}`    | déconnecter, suspendre, réactiver ou supprimer un compte (jamais un administrateur)     |
| `DELETE /api/admin/shared-teams/{jeton}`                               | retire le lien de partage d'une équipe                                                  |
| `GET`, `POST /api/teams`, `GET`, `PUT`, `DELETE /api/teams/{id}`       | les équipes du compte ; celle d'un autre compte n'existe pas (404)                      |
| `PUT`, `DELETE /api/teams/{id}/share`, `GET /api/shared-teams/{jeton}` | partage d'une équipe par lien, et sa lecture sans compte                                |

Les données du Pokédex sont écrites en JSON par PostgreSQL (`json_build_object`, `json_agg`) et renvoyées telles quelles : l'index se construit en 17 ms, une fiche en 9 ms. Elles ne changent qu'avec un import : les réponses portent un `ETag` tiré de la version des données, se gardent cinq minutes en cache, puis une journée pendant qu'elles sont revérifiées. Un client qui a déjà la version reçoit un `304`, sans corps.

### Comptes et sécurité

- **Session en cookie** `HttpOnly`, `SameSite=Lax`, préfixé `__Host-` en production (HTTPS, ce site seul) : le script d'une page ne peut pas le lire. « Se souvenir de moi » garde la connexion trente jours : chaque navigateur mémorisé est une ligne en base (`rememberme_token`), effacée à la déconnexion, et la valeur de son cookie change à l'usage. La table ne garde que des empreintes (SHA-256) de la série et de la valeur : une fuite ne donne aucun cookie. Un cookie copié ne sert donc plus après la déconnexion, et la session qu'il a ouverte se termine avec lui ; s'il revient avec une valeur périmée (plus d'une minute, mesurée en base), quelqu'un en détient une copie, et tous les navigateurs mémorisés du compte sont déconnectés. Deux requêtes simultanées ne changent la valeur qu'une fois : le navigateur garde toujours une valeur connue. Changer de mot de passe ou d'email, ou supprimer le compte, les oublie aussi ; ceux qui ne sont pas revenus depuis trente jours sont effacés au démarrage.
- **Mots de passe** : 12 caractères au moins, robustesse moyenne mesurée, refusés s'ils figurent dans une fuite connue (Have I Been Pwned, par empreinte partielle : le mot de passe ne quitte pas le serveur). Empreinte Argon2id.
- **Limites de débit**, en base : 5 inscriptions ou changements d'email par heure et par adresse IP (chacun dit si une adresse a un compte), 5 tentatives de connexion par quart d'heure, 10 mots de passe faux par quart d'heure pour les actions sensibles, 30 écritures d'équipes d'affilée puis une toutes les deux secondes. Au-delà, `429` avec `Retry-After`.
- **Falsification de requêtes (CSRF)** : une écriture doit venir du site lui-même (`Sec-Fetch-Site`, sinon `Origin`) et envoyer du JSON, qu'un autre site ne peut pas envoyer sans l'accord de l'API. Avec les cookies `SameSite`, cela fait trois verrous. Ils gardent toute écriture, quelle que soit son adresse : le routeur décode `/%61pi/` en `/api/`, un test de l'adresse telle qu'écrite laisserait passer un formulaire d'un autre site.
- **Requêtes coûteuses** : une inscription compte dans sa limite avant d'être vérifiée (la vérification interroge Have I Been Pwned, coupée au bout de 3 secondes) ; une équipe de mille membres est refusée par son nombre, sans mille contrôles ; Apache refuse un corps de plus de 64 Ko avant que PHP ne le lise. Les compteurs expirés sont effacés à chaque démarrage.
- **Injection SQL** : chaque valeur reçue passe en paramètre lié (`?`, `:id`), jamais dans le texte d'une requête ; les identifiants d'une adresse sont contraints par la route (`[1-9]\d{0,4}`, jeton de 22 caractères).
- **Injection de script (XSS)** : React échappe tout texte affiché, et le front n'insère jamais de HTML brut. La politique de contenu (CSP) de la page n'autorise que ses propres scripts, styles, polices et API, plus les images de PokéAPI : un script glissé dans la page ne s'exécuterait pas. Le nom d'une équipe partagée refuse les caractères de contrôle et ceux qui retournent le texte.
- **En-têtes** : l'API ajoute à chaque réponse une CSP qui n'autorise rien, `nosniff`, le refus d'être affichée dans un cadre (clickjacking), une politique de référent stricte et, en HTTPS, HSTS. Apache tait sa version et celle de PHP ; les médias partent avec leur type exact et ne sont pas intégrables par un autre site.
- **Redirection après connexion** : `?next=` n'accepte qu'une page de ce site (`//autre.site`, `/\autre.site` et `/.//autre.site` reviennent à l'accueil).
- **Sessions en base** : elles gardent une empreinte (CRC32C) de l'empreinte du mot de passe, jamais l'empreinte Argon2id elle-même : une fuite de la table des sessions ne donne rien à casser. Un mot de passe changé ailleurs termine toujours la session.
- **Double authentification**, facultative : un code à six chiffres (TOTP, RFC 6238, compatible avec Google Authenticator, Aegis, 1Password…) demandé après le mot de passe, ou l'un des dix codes de secours, chacun à usage unique. La clé est chiffrée en base (libsodium, clé tirée de `APP_SECRET`), les codes de secours n'y sont qu'en empreinte salée par compte ; un code se dépense en une seule requête SQL conditionnelle (deux connexions simultanées avec le même code : une seule passe). Un code faux compte dans la limite des connexions, par adresse, et dans une limite par compte (10 par heure, quelle que soit l'adresse). Si `APP_SECRET` change, les codes de secours connectent toujours, et l'appli se configure à nouveau. L'activer ou la désactiver ferme toutes les autres sessions et oublie les navigateurs mémorisés. La désactiver, ou tirer de nouveaux codes de secours, demande le mot de passe et un code, dans une session ouverte avec eux : un cookie volé et un mot de passe fuité ne suffisent pas à retirer le second facteur.
- **Déconnexion partout** : chaque compte a une version de session, gardée dans la session et dans la signature du cookie « Se souvenir de moi ». « Se déconnecter partout », une suspension, un rôle donné ou retiré l'augmentent : toutes les sessions ouvertes et tous les navigateurs mémorisés tombent à leur requête suivante.
- **Administration** : le rôle ne se donne qu'en console, jamais par l'API (`docker compose exec api php bin/console app:user:admin email` en dev, `docker compose run --rm app console app:user:admin email` avec l'image ; `--revoke` le retire). Un administrateur ne peut pas agir sur un autre, ni sur ses équipes partagées, et l'administration demande une connexion faite dans la session (mot de passe, et code s'il y a lieu) : un navigateur seulement mémorisé doit se reconnecter. Pour tout autre visiteur, connecté ou non, elle n'existe pas : l'API répond comme à une adresse inconnue (`404`, jamais `401` ni `403`, même pour une méthode refusée), le serveur sert `/fr/admin` comme une page introuvable, et le site affiche la page introuvable ; rien ne dit que l'adresse est la bonne. Un compte suspendu ne peut plus se connecter et ses équipes partagées disparaissent du lien, sans être effacées. Chaque action, et chaque rôle donné ou retiré en console, va au journal `admin_action`, où le rôle de l'API peut seulement ajouter une ligne, sans en choisir le numéro ni la date : ni modifier, ni effacer, ni antidater.
- **Polices servies par le site** : aucune requête vers un service tiers, qui apprendrait chaque visite.
- **Aucun envoi d'email** : l'adresse identifie le compte, elle n'est pas vérifiée. La confirmation d'adresse et la réinitialisation du mot de passe attendront un serveur d'envoi. Conséquence assumée : l'inscription et le changement d'email disent qu'une adresse a déjà un compte (`409`), à eux deux 5 essais par heure et par adresse IP ; la connexion, elle, ne dit jamais si l'adresse existe.

### Sécurité

Ce qui protège le site, en plus des comptes ci-dessus. Pour signaler une faille : [SECURITY.md](../SECURITY.md), aussi annoncé par `/.well-known/security.txt` (RFC 9116).

- **Origine fixe** : les liens absolus (canonical, hreflang, Open Graph, sitemap, `robots.txt`, `security.txt`) viennent de `SITE_URL`, jamais de l'en-tête `Host` : une requête ne peut pas glisser un autre site dans une page mise en cache. `TRUSTED_HOSTS` refuse en plus tout autre nom.
- **Pages 404** : l'adresse demandée n'est jamais recopiée dans la page, et le remplissage de la page n'interprète pas ce qu'il insère (`$1` dans un nom reste du texte).
- **Chaîne d'approvisionnement** : les actions GitHub sont épinglées par leur commit, les images de base par leur empreinte (`@sha256:…`) ; Dependabot propose chaque semaine leurs mises à jour et celles de Composer et npm. `composer audit` et `npm audit` font partie de `php bin/qa` et `npm run qa` : une dépendance livrée avec une faille connue bloque la PR. La CI ne garde pas son jeton Git après le checkout (`persist-credentials: false`) et n'a que le droit de lire le dépôt.
- **Vérifié sur l'image** : `qa-production.mjs` rejoue un `Host` choisi par l'attaquant, une adresse de l'API encodée, un formulaire d'un autre site vers une adresse encodée, un corps de 100 Ko, `TRACE`, `/.env`, et vérifie les en-têtes des fichiers servis par Apache et `security.txt`. Il vérifie aussi que `postgres` est le seul superutilisateur, refusé par le réseau, et que son mot de passe est hors de portée de `app`.
- **Limites connues** : l'inscription et le changement d'email disent qu'une adresse a déjà un compte (voir plus haut), faute d'envoi d'emails. Le code de la page d'administration se télécharge à l'ouverture de `/fr/admin` et son nom figure dans le code du site, que le dépôt public montre de toute façon : il ne contient aucune donnée, que l'API ne donne qu'aux administrateurs. Les images viennent de `raw.githubusercontent.com`, que la CSP autorise en entier : un autre dépôt n'y servirait qu'une image. Un ancien `APP_SECRET` de dev figure dans l'historique Git : il n'a jamais servi en production, qui tire le sien au hasard.

## Front

Une application React d'une seule page, avec React Router : chaque écran a son adresse, partageable. Chaque adresse commence par sa langue, `/fr` ou `/en` :

| Adresse                     | Écran                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `/fr`                       | la liste : recherche, types, génération, tri, Shiny, sprites animés, formes                  |
| `/fr/pokemon/{slug}`        | la fiche : rendus, formes, stats, sensibilités, évolutions, talents, profil, capacités       |
| `/fr/team`                  | l'équipe : une seule sans compte (gardée dans le navigateur), plusieurs avec un compte       |
| `/fr/team/shared/{jeton}`   | une équipe partagée, en lecture seule                                                        |
| `/fr/compare?ids=6,9`       | le comparateur : deux à quatre Pokémon côte à côte, l'adresse se partage                     |
| `/fr/encounter`             | les rencontres : Pokémon sauvage, duel d'équipes, rencontre de dresseurs                     |
| `/fr/encounter/wild`        | reconnaître un Pokémon à sa silhouette et à son cri : écrire son nom, en trois essais        |
| `/fr/encounter/duel`        | son équipe contre une autre (`?team=6,9,3&name=…`) ou une équipe tirée au hasard             |
| `/fr/encounter/meet`        | le QR code de son équipe, que l'autre dresseur scanne pour lancer le duel                    |
| `/fr/admin`                 | l'administration (`ROLE_ADMIN`) : chiffres, comptes, équipes partagées, journal              |
| `/fr/login`, `/fr/register` | connexion et inscription, puis retour à la page d'où l'on venait                             |
| `/fr/account`               | le compte : changer d'email ou de mot de passe, télécharger ses données, supprimer le compte |
| `/fr/legal`, `/fr/privacy`  | mentions légales et politique de confidentialité                                             |

- **La langue dans l'adresse** : un lien s'ouvre dans la langue où il a été partagé, et chaque langue a ses adresses. Une adresse sans langue (un ancien lien, un lien de partage d'équipe) s'ouvre dans la langue préférée du visiteur, gardée dans le navigateur ; cette redirection ne garde que le chemin, elle ne peut pas mener ailleurs. Le sélecteur ouvre la même page dans l'autre langue.

- **Une seule fois l'index** : au démarrage, le front charge `GET /api/pokedex` (environ 110 Ko compressés) et demande qui est connecté. Recherche, filtres et tris se font ensuite sans réseau. Les filtres et la page vivent dans l'adresse ; les préférences d'affichage (Shiny, animés, formes, tout sur une page) dans le navigateur.
- **Liste par pages** : 60 Pokémon par page, pour ne pas faire défiler 1 025 cartes. Changer un filtre revient à la page 1, et le bouton précédent du navigateur revient à la page d'avant. Qui préfère tout voir peut l'afficher sur une seule page : les cartes arrivent alors par lots, au fil du défilement.
- **Une fiche par langue** : la route d'une fiche charge `GET /api/{fr,en}/pokemon/{id}` avant d'afficher, et le survol d'une carte la précharge. Changer de langue enregistre aussi le choix dans le compte.
- **L'équipe** : sans compte, une équipe de six, gardée dans le navigateur. À la connexion, elle devient une équipe du compte. Connecté, chaque modification part aussitôt à l'API, une à la fois ; en cas d'erreur, le front recharge les équipes du serveur. Une équipe garde une forme par espèce : ajouter Méga-Dracaufeu X remplace Dracaufeu.
- **Formes de combat** : la fiche d'une Méga-Évolution ou d'une Primo-Résurgence dit l'objet à tenir (ou la capacité à connaître) et l'écart de chaque statistique avec la forme de base. Une forme Gigamax garde les statistiques de sa forme de base, ce que la fiche explique ; PokéAPI donne à toutes un poids de 1 000 kg qui n'est qu'un bouche-trou : comme les jeux, la fiche affiche une taille minimale et un poids inconnu. Le panneau des évolutions range ces formes à part, après l'espèce qui les prend, avec leur déclencheur : ce ne sont pas des évolutions. PokéAPI ne donne aucune capacité aux formes Gigamax : l'API renvoie celles de la forme de base, et la fiche le signale.
- **L'arbre des évolutions** : chaque branche sur sa rangée, une flèche de chaque Pokémon vers ce en quoi il évolue (Armulys vers Charmillon, Blindalys vers Papinox ; M. Mime de Galar seul vers M. Glaquette). Quand le panneau est trop étroit pour les stades côte à côte, l'arbre devient une liste où chaque évolution est en retrait sous son Pokémon.
- **Mise en page stable** : changer de forme ne déplace pas la page. Le nom tient sur une ligne, à une taille calculée selon sa longueur, et la page défile d'autant que l'en-tête grandit, pour que la rangée des formes reste sous le pointeur.
- **Sur téléphone** (640 px et moins), la navigation passe dans un menu, sous l'en-tête, qui se ferme avec Échap, un clic à côté ou en suivant un lien : le logo, la recherche, la langue et le compte restent visibles, même à 320 px.
- **Le compte** : chaque changement redemande le mot de passe, et la suppression passe par une fenêtre de confirmation du site. Le site n'ouvre jamais de fenêtre du navigateur (`alert`, `confirm`) : ses questions sont des dialogues modaux natifs, qui gardent le focus et se ferment avec Échap.
- **Export Showdown** : la page de l'équipe donne le texte à coller dans le constructeur de Pokémon Showdown. Showdown reconnaît une espèce par son nom anglais ; le nom d'une forme vient de son slug, avec une petite table pour les formes que Showdown nomme autrement.
- **Clic droit sur une carte** (ou touche Menu, ou Maj+F10) : ajouter à l'équipe, ouvrir, ouvrir dans un onglet, écouter le cri, copier le lien.
- **Comparateur** : jusqu'à quatre Pokémon, ajoutés depuis le menu d'une carte, la fiche ou la recherche de la page, chacun avec sa couleur. Une toile des statistiques (SVG), où le classement des totaux montre ou cache chaque Pokémon ; chaque statistique en barres (la meilleure en évidence), sans défilement de côté sur téléphone ; les tailles à l'échelle, debout côte à côte, et les poids ; les talents ; et, en carte de chaleur, seulement les types d'attaque où leurs sensibilités diffèrent. La sélection est gardée dans le navigateur et dans l'adresse, qui ne garde que des numéros connus.
- **Rencontres** : le Pokémon sauvage se devine en écrivant son nom, dans l'une ou l'autre langue, sans tenir compte des accents ni de la ponctuation ; une faute de frappe est signalée sans coûter d'essai, et trois indices (type, génération, première lettre) aident. Le duel et la rencontre de dresseurs sont des pronostics, pas des combats. Le duel compare chaque membre à chaque adversaire : le meilleur coup de ses types contre celui de l'adversaire, puis les statistiques de base et la vitesse ; capacités, talents et objets ne comptent pas. La rencontre de dresseurs ne passe pas par l'API : le QR code porte l'adresse du duel avec l'équipe et le nom (24 caractères, sans caractère de contrôle, affiché comme du texte), et le téléphone de l'autre l'ouvre avec son propre appareil photo. Le site ne demande pas la caméra (`Permissions-Policy: camera=()`).
- **Hors ligne** : l'application installée (manifeste et icônes) garde ce qui a été vu avec un service worker, `apps/web/public/sw.js`, actif seulement dans l'image : les pages (le réseau d'abord), le build et les médias (leur adresse change avec leur contenu), et les réponses publiques de l'API. Rien d'un compte n'y entre : la session (`no-store`), les équipes du compte (`private`) et les écritures attendent le réseau. Chaque cache a une taille maximale. Hors ligne, un bandeau le dit, et un écran pas encore vu l'explique au lieu d'une erreur.
- **Recherche rapide** : `Ctrl K` (`⌘K` sur Mac) depuis n'importe quel écran ; `/` place le curseur dans la recherche de la liste ; les flèches gauche et droite passent d'une fiche à la voisine.

## Arborescence

```
pokedex/
├── apps/
│   ├── api/                  API Symfony
│   │   ├── config/           configuration des bundles, routes (/api, et les pages en production)
│   │   ├── src/
│   │   │   ├── Command/      commandes console (import PokéAPI, rôle de la base, administrateurs)
│   │   │   ├── Controller/   un dossier par domaine (Pokedex, Account, Team, Admin), réponses JSON ; Page/ hors de /api
│   │   │   ├── Dto/          saisies reçues par l'API, et leurs règles de validation
│   │   │   ├── Entity/       entités Doctrine (Pokédex en lecture seule : seul l'import l'écrit)
│   │   │   ├── Enum/         valeurs fermées : langues, nature de forme, catégorie de capacité…
│   │   │   ├── EventListener/ erreurs problem+json, protection CSRF, en-têtes de sécurité, limite des inscriptions
│   │   │   ├── Http/         format des erreurs, cache HTTP des données du Pokédex
│   │   │   ├── Migrations/   schéma de la base, versionné (Doctrine Migrations)
│   │   │   ├── Page/         titre, description, statut et liens de chaque adresse du front
│   │   │   ├── Query/        lectures écrites en SQL, qui rendent du JSON
│   │   │   ├── Repository/   requêtes en base
│   │   │   ├── Security/     réponses JSON de la connexion, navigateurs mémorisés, comptes suspendus
│   │   │   │   └── TwoFactor/ codes TOTP, codes de secours, chiffrement de la clé, contrôle à la connexion
│   │   │   ├── Service/      logique métier
│   │   │   │   ├── Account/  inscription, email, mot de passe, double authentification, suppression
│   │   │   │   ├── Admin/    actions de l'administration, et leur journal
│   │   │   │   ├── Archive/  export du Pokédex en un fichier, et son chargement
│   │   │   │   ├── Import/   import du Pokédex : lecture par vagues, écriture en base
│   │   │   │   ├── Media/    sources à traiter, et enregistrement des fichiers faits
│   │   │   │   ├── PokeApi/  client PokéAPI, lecture de ses réponses (Mapper/) en objets typés (Record/)
│   │   │   │   └── Team/     écriture des équipes et de leur partage
│   │   │   ├── Validator/    règles qui demandent la base (Pokémon connus, une espèce par équipe)
│   │   │   └── View/         objets renvoyés par l'API
│   │   └── tests/            PHPUnit, même arborescence que src/
│   │       ├── Api/          l'API appelée comme le fait le front : requêtes JSON, cookies
│   │       └── Fixtures/     réponses PokéAPI réduites, servies aux tests à la place du réseau
│   └── web/                  front React
│       ├── e2e/              parcours dans le navigateur (Playwright, axe), du téléphone à l'ultra-wide
│       ├── scripts/          contrôles du front, et Lighthouse
│       └── src/
│           ├── app/          point d'entrée, routes, en-tête et pied de page
│           ├── features/     une fonctionnalité par dossier : pokedex, pokemon, team, compare, encounter, account, admin, search
│           ├── shared/       client API, traductions, messages, composants réutilisables
│           ├── styles/       styles globaux et variables de design
│           └── test/         configuration des tests
├── docker/
│   ├── dev/api/              image de dev de l'API : PHP, Apache, point d'entrée
│   ├── dev/web/              image de dev du front : Node, Vite
│   ├── prod/                 image de production : Dockerfile, Apache, PHP, point d'entrée
│   ├── init-env.mjs          génère .env (identifiants aléatoires)
│   ├── qa.mjs                vérification de la stack de dev, parcours compris
│   └── qa-production.mjs     vérification de l'image de production, parcours et Lighthouse compris
├── docs/                     architecture, conventions, design d'origine
├── media/                    traitement des images et des cris (sharp), et ses tests
├── scripts/                  contrôles des scripts du dépôt (hors apps/), et leurs outils communs
├── compose.yaml              le Pokédex en production
├── compose.dev.yaml          la stack de dev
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
| JSON écrit par PostgreSQL               | Pas d'entités chargées puis converties : une requête par réponse, et un JSON prêt à envoyer.                                      |
| Session plutôt que jeton (JWT)          | Un front sur la même origine : un cookie `HttpOnly` est hors de portée des scripts, et une session se révoque côté serveur.       |

## Qualité

| Outil                        | API                                                                             | Front                         | Scripts du dépôt                                     |
| ---------------------------- | ------------------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------- |
| Style                        | PHP-CS-Fixer (règles Symfony + risky)                                           | Prettier                      | Prettier (aussi YAML et Markdown)                    |
| Analyse statique             | PHPStan niveau max                                                              | TypeScript strict, oxlint     | oxlint                                               |
| Dépendances                  | `composer audit` (paquets livrés)                                               | `npm audit` (paquets livrés)  | —                                                    |
| Tests                        | PHPUnit, sur PostgreSQL (une transaction annulée par test), API appelée en HTTP | Vitest + Testing Library      | `node:test`, à côté du script testé (aussi `media/`) |
| Tout d'un coup, en parallèle | `php bin/qa`, dans `apps/api`                                                   | `npm run qa`, dans `apps/web` | `npm run qa`, à la racine                            |

Le front et les scripts du dépôt partagent le même style : `.prettierrc.json` et `.nvmrc` sont à la racine. La stack de dev se vérifie avec `node docker/qa.mjs`, l'image de production avec `node docker/qa-production.mjs`, depuis la racine.

Les deux lancent aussi, contre la stack qu'ils ont démarrée :

- **Les parcours** (`apps/web/e2e`, Playwright) : chercher un Pokémon et ouvrir sa page, changer de langue, une adresse qui n'existe pas, les pages légales, composer une équipe et l'exporter pour Showdown, créer un compte, activer puis désactiver la double authentification, et le supprimer ; comparer, deviner un Pokémon sauvage, le duel et la rencontre, le menu du téléphone, la consultation hors ligne. Chacun tourne sur téléphone, tablette, laptop et écran ultra-wide (3440 px), et axe vérifie chaque écran (WCAG 2.2 AA, aucune faute tolérée).
- **La mise en page** (`e2e/layout.e2e.ts`) : chaque page, de 320 à 3440 px de large, sans défilement horizontal, sans élément qui dépasse de l'écran, sans texte coupé, sans boutons qui se chevauchent, sans mot coupé en fin de ligne, avec le logo visible ; une grille (cartes, onglets, tuiles) ne laisse jamais un élément seul sous des rangées pleines, et les cartes d'une même rangée ont la même taille et leur nom à la même hauteur. `npm run e2e` dans `apps/web` les relance seuls contre la stack de dev ; la première fois, `npx playwright install chromium` installe le navigateur.
- **Lighthouse** (`apps/web/scripts/lighthouse.ts`, image de production seulement : le serveur de Vite n'est pas rapide) : l'accueil et une page Pokémon, comme sur un téléphone en 4G lente. Accessibilité, bonnes pratiques et SEO à 100, performance à 75 au moins (médiane de trois mesures : ce score varie d'un passage à l'autre).
