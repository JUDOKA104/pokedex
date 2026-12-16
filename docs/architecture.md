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
- En dev, Vite sert le front sur le port 5173 et redirige `/api` et `/media` vers Apache (voir `apps/web/vite.config.ts`). En production, Apache sert les trois (voir [Production](#production)).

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
- `node docker/qa.mjs` démarre la stack et vérifie l'API, la connexion à PostgreSQL et le front (page et proxy `/api`). La CI lance la même commande.

## Production

```
localhost:8080 ──► app (judoka104/pokedex : Apache, front compilé, Symfony, données, médias) ──► database (postgres:18)
                                        ▲                                                         ▲
                                        └──────── secrets (volume, lisible par root seulement) ───┘
```

`compose.yaml` lance le Pokédex sans aucun réglage : `docker compose up --detach --wait`, puis http://localhost:8080. L'image vient de Docker Hub ; `--build` la construit depuis le dépôt.

| Service    | Image                   | Rôle                                                                                                          |
| ---------- | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `secrets`  | `busybox`               | au premier démarrage, tire au hasard les deux mots de passe de la base et le secret de Symfony, puis s'arrête |
| `database` | `postgres:18-alpine`    | données, dans le volume `database-data` ; aucun port ouvert vers l'extérieur                                  |
| `app`      | `judoka104/pokedex:1.0` | joue les migrations, remplit une base vide, puis Apache sert le front, `/media` et `/api` sur le port 8080    |

- **Une seule image** (`docker/prod/Dockerfile`, en plusieurs étapes) : le front compilé par Vite, l'API sans ses outils de dev (classes listées une fois, `.env` compilé, cache préchauffé), et ce que la machine qui construit a produit : l'archive `apps/api/data/pokedex.gz` et les médias de `apps/api/public/media`. Une base vide se remplit depuis l'archive, sans PokéAPI. Sans archive (un clone neuf, la CI), l'image importe le Pokédex depuis PokéAPI à son premier démarrage (une quarantaine de secondes) et les images viennent de GitHub.
- **Aucun secret dans le dépôt ni dans l'image** : le service `secrets` les écrit dans un volume, lisibles par root seulement. `docker compose down` les garde ; `down --volumes` efface la base et les secrets ensemble.
- **Deux rôles PostgreSQL** : le propriétaire (`pokedex`) joue les migrations et l'import, au démarrage. Ensuite, PHP se connecte avec `pokedex_app` (`bin/console database:app-role`), qui lit le Pokédex et n'écrit que les comptes, les équipes, les sessions et les compteurs des limites. Il ne peut ni vider une table, ni changer le schéma, et une requête est coupée au bout de 10 secondes. Le point d'entrée lit les secrets en root ; PHP tourne en `www-data`, qui ne peut pas lire le mot de passe du propriétaire.
- **Droits réduits** : le conteneur `app` perd toutes les capacités Linux sauf changer d'utilisateur, aucun processus ne peut en regagner (`no-new-privileges`), et le code appartient à root : `www-data` n'écrit que dans le cache de Symfony.
- **En-têtes de sécurité** : Symfony pose ceux de l'API ; Apache pose ceux des pages et des fichiers, les mêmes que `vite preview` (CSP sans script ni style en ligne, `frame-ancestors 'none'`, HSTS…).
- **Cache** : les fichiers du build et des médias ont un nom qui change avec leur contenu, gardés un an ; la page est revalidée à chaque visite. Les réponses de l'API gardées par le navigateur portent l'empreinte de son code (`?v=…`, calculée à la construction) : après une mise à jour, le nouveau front ne reçoit jamais une réponse de l'ancienne API.
- **Journaux** : une ligne JSON par requête sur la sortie du conteneur (date, adresse IP, méthode, chemin sans paramètres, statut, taille, durée), comme le dit la politique de confidentialité ; les erreurs de Symfony en JSON sur la sortie d'erreur. `docker compose logs app` les montre.
- **En ligne** : le site attend un proxy HTTPS devant lui. Le cookie de session est réservé à HTTPS (préfixe `__Host-`), sauf sur `localhost`, que les navigateurs traitent comme sûr. `TRUSTED_PROXIES` donne l'adresse du proxy, pour que l'API voie l'adresse du visiteur (limites de tentatives) et HTTPS ; `PORT` change le port (8080 par défaut).
- `node docker/qa-production.mjs` construit l'image, démarre une stack à part (projet `pokedex-qa`, port 8090), vérifie les pages et leurs en-têtes, l'API, les droits du rôle `pokedex_app` et ceux des secrets, puis l'efface. La CI lance la même commande.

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

Toutes les réponses sont en JSON ; les erreurs suivent la RFC 9457 (`application/problem+json`), avec un `code` stable que le front traduit (`email_taken`, `wrong_password`, `too_many_requests`…) et, pour une saisie refusée, la liste des champs en cause (`violations`).

| Route                                                                  | Rôle                                                                                    |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /api/pokedex`                                                     | l'index : types et leurs noms, table des types, toutes les formes, leurs images         |
| `GET /api/{fr,en}/pokemon/{id}`                                        | la fiche d'une forme, dans une langue : talents, formes, évolutions, capacités, voisins |
| `POST /api/auth/register`, `login`, `logout`, `GET /api/auth/session`  | inscription (connecte aussi), connexion, déconnexion, compte connecté ou `null`         |
| `GET`, `PATCH`, `DELETE /api/account`                                  | le compte, sa langue, sa suppression (mot de passe demandé, équipes comprises)          |
| `PUT /api/account/email`, `PUT /api/account/password`                  | changement d'email ou de mot de passe, avec le mot de passe actuel                      |
| `GET /api/account/export`                                              | toutes les données du compte, en fichier JSON                                           |
| `GET`, `POST /api/teams`, `GET`, `PUT`, `DELETE /api/teams/{id}`       | les équipes du compte ; celle d'un autre compte n'existe pas (404)                      |
| `PUT`, `DELETE /api/teams/{id}/share`, `GET /api/shared-teams/{jeton}` | partage d'une équipe par lien, et sa lecture sans compte                                |

Les données du Pokédex sont écrites en JSON par PostgreSQL (`json_build_object`, `json_agg`) et renvoyées telles quelles : l'index se construit en 17 ms, une fiche en 9 ms. Elles ne changent qu'avec un import : les réponses portent un `ETag` tiré de la version des données, se gardent cinq minutes en cache, puis une journée pendant qu'elles sont revérifiées. Un client qui a déjà la version reçoit un `304`, sans corps.

### Comptes et sécurité

- **Session en cookie** `HttpOnly`, `SameSite=Lax`, préfixé `__Host-` en production (HTTPS, ce site seul) : le script d'une page ne peut pas le lire. « Se souvenir de moi » garde la connexion trente jours ; changer de mot de passe ou d'email déconnecte les autres navigateurs.
- **Mots de passe** : 12 caractères au moins, robustesse moyenne mesurée, refusés s'ils figurent dans une fuite connue (Have I Been Pwned, par empreinte partielle : le mot de passe ne quitte pas le serveur). Empreinte Argon2id.
- **Limites de débit**, en base : 5 inscriptions par heure et par adresse IP, 5 tentatives de connexion par quart d'heure, 10 mots de passe faux par quart d'heure pour les actions sensibles, 30 écritures d'équipes d'affilée puis une toutes les deux secondes. Au-delà, `429` avec `Retry-After`.
- **Falsification de requêtes (CSRF)** : une écriture doit venir du site lui-même (`Sec-Fetch-Site`, sinon `Origin`) et envoyer du JSON, qu'un autre site ne peut pas envoyer sans l'accord de l'API. Avec les cookies `SameSite`, cela fait trois verrous.
- **Injection SQL** : chaque valeur reçue passe en paramètre lié (`?`, `:id`), jamais dans le texte d'une requête ; les identifiants d'une adresse sont contraints par la route (`[1-9]\d{0,4}`, jeton de 22 caractères).
- **Injection de script (XSS)** : React échappe tout texte affiché, et le front n'insère jamais de HTML brut. La politique de contenu (CSP) de la page n'autorise que ses propres scripts, styles, polices et API, plus les images de PokéAPI : un script glissé dans la page ne s'exécuterait pas. Le nom d'une équipe partagée refuse les caractères de contrôle et ceux qui retournent le texte.
- **En-têtes** : l'API ajoute à chaque réponse une CSP qui n'autorise rien, `nosniff`, le refus d'être affichée dans un cadre (clickjacking), une politique de référent stricte et, en HTTPS, HSTS. Apache tait sa version et celle de PHP ; les médias partent avec leur type exact et ne sont pas intégrables par un autre site.
- **Redirection après connexion** : `?next=` n'accepte qu'une page de ce site (`//autre.site` et `/\autre.site` reviennent à l'accueil).
- **Polices servies par le site** : aucune requête vers un service tiers, qui apprendrait chaque visite.
- **Aucun envoi d'email** : l'adresse identifie le compte, elle n'est pas vérifiée. La confirmation d'adresse et la réinitialisation du mot de passe attendront un serveur d'envoi.

## Front

Une application React d'une seule page, avec React Router : chaque écran a son adresse, partageable. Chaque adresse commence par sa langue, `/fr` ou `/en` :

| Adresse                     | Écran                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `/fr`                       | la liste : recherche, types, génération, tri, Shiny, sprites animés, formes                  |
| `/fr/pokemon/{slug}`        | la fiche : rendus, formes, stats, sensibilités, évolutions, talents, profil, capacités       |
| `/fr/team`                  | l'équipe : une seule sans compte (gardée dans le navigateur), plusieurs avec un compte       |
| `/fr/team/shared/{jeton}`   | une équipe partagée, en lecture seule                                                        |
| `/fr/login`, `/fr/register` | connexion et inscription, puis retour à la page d'où l'on venait                             |
| `/fr/account`               | le compte : changer d'email ou de mot de passe, télécharger ses données, supprimer le compte |
| `/fr/legal`, `/fr/privacy`  | mentions légales et politique de confidentialité                                             |

- **La langue dans l'adresse** : un lien s'ouvre dans la langue où il a été partagé, et chaque langue a ses adresses. Une adresse sans langue (un ancien lien, un lien de partage d'équipe) s'ouvre dans la langue préférée du visiteur, gardée dans le navigateur ; cette redirection ne garde que le chemin, elle ne peut pas mener ailleurs. Le sélecteur ouvre la même page dans l'autre langue.

- **Une seule fois l'index** : au démarrage, le front charge `GET /api/pokedex` (environ 110 Ko compressés) et demande qui est connecté. Recherche, filtres et tris se font ensuite sans réseau. Les filtres et la page vivent dans l'adresse ; les préférences d'affichage (Shiny, animés, formes, tout sur une page) dans le navigateur.
- **Liste par pages** : 60 Pokémon par page, pour ne pas faire défiler 1 025 cartes. Changer un filtre revient à la page 1, et le bouton précédent du navigateur revient à la page d'avant. Qui préfère tout voir peut l'afficher sur une seule page : les cartes arrivent alors par lots, au fil du défilement.
- **Une fiche par langue** : la route d'une fiche charge `GET /api/{fr,en}/pokemon/{id}` avant d'afficher, et le survol d'une carte la précharge. Changer de langue enregistre aussi le choix dans le compte.
- **L'équipe** : sans compte, une équipe de six, gardée dans le navigateur. À la connexion, elle devient une équipe du compte. Connecté, chaque modification part aussitôt à l'API, une à la fois ; en cas d'erreur, le front recharge les équipes du serveur. Une équipe garde une forme par espèce : ajouter Méga-Dracaufeu X remplace Dracaufeu.
- **Formes de combat** : la fiche d'une Méga-Évolution ou d'une Primo-Résurgence dit l'objet à tenir (ou la capacité à connaître) et l'écart de chaque statistique avec la forme de base. Une forme Gigamax garde les statistiques de sa forme de base, ce que la fiche explique ; PokéAPI donne à toutes un poids de 1 000 kg qui n'est qu'un bouche-trou : comme les jeux, la fiche affiche une taille minimale et un poids inconnu. Le panneau des évolutions range ces formes à part, après l'espèce qui les prend, avec leur déclencheur : ce ne sont pas des évolutions. PokéAPI ne donne aucune capacité aux formes Gigamax : l'API renvoie celles de la forme de base, et la fiche le signale.
- **Mise en page stable** : changer de forme ne déplace pas la page. Le nom tient sur une ligne, à une taille calculée selon sa longueur, et la page défile d'autant que l'en-tête grandit, pour que la rangée des formes reste sous le pointeur.
- **Le compte** : chaque changement redemande le mot de passe, et la suppression passe par une fenêtre de confirmation du site. Le site n'ouvre jamais de fenêtre du navigateur (`alert`, `confirm`) : ses questions sont des dialogues modaux natifs, qui gardent le focus et se ferment avec Échap.
- **Export Showdown** : la page de l'équipe donne le texte à coller dans le constructeur de Pokémon Showdown. Showdown reconnaît une espèce par son nom anglais ; le nom d'une forme vient de son slug, avec une petite table pour les formes que Showdown nomme autrement.
- **Clic droit sur une carte** (ou touche Menu, ou Maj+F10) : ajouter à l'équipe, ouvrir, ouvrir dans un onglet, écouter le cri, copier le lien.
- **Recherche rapide** : `Ctrl K` (`⌘K` sur Mac) depuis n'importe quel écran ; `/` place le curseur dans la recherche de la liste ; les flèches gauche et droite passent d'une fiche à la voisine.

## Arborescence

```
pokedex/
├── apps/
│   ├── api/                  API Symfony
│   │   ├── config/           configuration des bundles, routes (préfixe /api)
│   │   ├── src/
│   │   │   ├── Command/      commandes console (import PokéAPI)
│   │   │   ├── Controller/   un dossier par domaine (Pokedex, Account, Team), réponses JSON
│   │   │   ├── Dto/          saisies reçues par l'API, et leurs règles de validation
│   │   │   ├── Entity/       entités Doctrine (Pokédex en lecture seule : seul l'import l'écrit)
│   │   │   ├── Enum/         valeurs fermées : langues, nature de forme, catégorie de capacité…
│   │   │   ├── EventListener/ erreurs problem+json, protection CSRF, en-têtes de sécurité
│   │   │   ├── Http/         format des erreurs, cache HTTP des données du Pokédex
│   │   │   ├── Migrations/   schéma de la base, versionné (Doctrine Migrations)
│   │   │   ├── Query/        lectures écrites en SQL, qui rendent du JSON
│   │   │   ├── Repository/   requêtes en base
│   │   │   ├── Security/     réponses JSON de la connexion et de la déconnexion
│   │   │   ├── Service/      logique métier
│   │   │   │   ├── Account/  inscription, changement d'email et de mot de passe, suppression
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
│       └── src/
│           ├── app/          point d'entrée, routes, en-tête et pied de page
│           ├── features/     une fonctionnalité par dossier : pokedex, pokemon, team, account, search
│           ├── shared/       client API, traductions, messages, composants réutilisables
│           ├── styles/       styles globaux et variables de design
│           └── test/         configuration des tests
├── docker/
│   ├── dev/api/              image de dev de l'API : PHP, Apache, point d'entrée
│   ├── dev/web/              image de dev du front : Node, Vite
│   ├── prod/                 image de production : Dockerfile, Apache, PHP, point d'entrée
│   ├── init-env.mjs          génère .env (identifiants aléatoires)
│   ├── qa.mjs                vérification de la stack de dev
│   └── qa-production.mjs     vérification de l'image de production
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
| Tests                        | PHPUnit, sur PostgreSQL (une transaction annulée par test), API appelée en HTTP | Vitest + Testing Library      | `node:test`, à côté du script testé (aussi `media/`) |
| Tout d'un coup, en parallèle | `php bin/qa`, dans `apps/api`                                                   | `npm run qa`, dans `apps/web` | `npm run qa`, à la racine                            |

Le front et les scripts du dépôt partagent le même style : `.prettierrc.json` et `.nvmrc` sont à la racine. La stack de dev se vérifie avec `node docker/qa.mjs`, l'image de production avec `node docker/qa-production.mjs`, depuis la racine.
