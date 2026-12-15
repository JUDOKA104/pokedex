# Pokédex

Le projet fil rouge des trois jours : un Pokédex des 151 premiers Pokémon, avec une équipe à composer.

- **Lundi (JavaScript)** : récupérer les données, afficher la liste et la fiche, composer l'équipe.
- **Mardi (PHP)** : la même application servie par PHP, avec une base de données et l'équipe enregistrée.
- **Mercredi (Git et Docker)** : finitions, puis l'application en conteneurs.

Le design est fourni : tu n'écris que le JavaScript. Tout se passe dans le dossier `js/`.

## Démarrer

1. En haut de cette page, clique sur **Use this template**, puis **Create a new repository** : crée ton propre dépôt `pokedex` sur ton compte GitHub.
2. Clone **ton** dépôt :
   ```bash
   git clone https://github.com/<ton-compte>/pokedex.git
   cd pokedex
   code .
   ```
3. Ouvre `index.html` dans le navigateur (double-clic sur le fichier, depuis ton explorateur de fichiers), avec la console ouverte (F12).
4. Un commit dès qu'une fonction marche, et un `git push` après chaque commit : ton travail est à l'abri, et c'est l'état de ton dépôt en fin de journée qui compte pour la note du fil rouge.

## Les étapes

Les énoncés sont sur le site de la formation, dans le projet **Pokédex** : une page par étape, avec sa mission et les chapitres utiles. Ton formateur te donne le lien de l'étape du jour.

Dans le code, chaque fonction à écrire porte un `TODO` avec son niveau (★ facile, ★★ moyen, ★★★ difficile) et la section de la page de l'étape où se trouve sa consigne.

## Les tests

Ouvre `tests.html` dans le navigateur, à côté d'`index.html` : chaque test dit `OK` ou `À FAIRE`, avec la valeur attendue et celle que ta fonction renvoie. Au départ, presque tout est à faire ; recharge la page après chaque fonction écrite. `tests.html?step=1` n'affiche que les tests de l'étape 1.

Les tests vérifient les fonctions qui calculent (données, recherche, règles de l'équipe). L'affichage se vérifie à l'écran, dans `index.html`. Ne modifie pas les tests pour les faire passer : modifie ton code.

**Bloqué ?** Après chaque correction en direct, la solution de l'étape est sur une branche de ce dépôt : `step-1-solution`, `step-2-solution`, `step-3-solution`. Pour remplacer seulement le fichier de l'étape, sans toucher au reste de ton code :

```bash
git remote add starter https://github.com/mickaellambert-training/pokedex.git   # une seule fois
git fetch starter
git checkout starter/step-1-solution -- js/data.js
```

(`step-2-solution` et `js/pokedex.js` pour l'étape 2, `step-3-solution` et `js/team.js` pour l'étape 3.) Sans Git, chaque solution se télécharge aussi en zip : [étape 1](https://github.com/mickaellambert-training/pokedex/archive/refs/heads/step-1-solution.zip), [étape 2](https://github.com/mickaellambert-training/pokedex/archive/refs/heads/step-2-solution.zip), [étape 3](https://github.com/mickaellambert-training/pokedex/archive/refs/heads/step-3-solution.zip).

## Organisation des fichiers

```
index.html        les trois vues (liste, fiche, équipe)
css/style.css     le design, fourni : tu n'as pas à le modifier
js/data.js        étape 1 : charger et transformer les données
js/pokedex.js     étape 2 : la liste, la recherche, le tri, la fiche
js/team.js        étape 3 : l'équipe
js/main.js        fourni : le point d'entrée, qui enchaîne le tout
tests.html        les tests, à ouvrir dans le navigateur
tests/            le lanceur et les tests de chaque étape, fournis
```

Les données viennent du dépôt [pokedex-data](https://github.com/mickaellambert-training/pokedex-data), qui décrit chaque champ.

## Crédits

- Design adapté du [Pokédex de Ricardo Schiniegoski](https://www.figma.com/community/file/979132880663340794), sous licence CC BY 4.0.
- Données et images : [PokéAPI](https://pokeapi.co/).
- Pokémon et les noms des personnages sont des marques de Nintendo, Game Freak et The Pokémon Company. Ce dépôt sert uniquement à l'apprentissage.
- Code sous licence MIT.
