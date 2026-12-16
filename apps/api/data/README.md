# Archive du Pokédex

`php bin/console pokedex:export` écrit ici `pokedex.gz` : toutes les données du Pokédex, sans les comptes. Le fichier est ignoré par Git.

Au démarrage, une base vide se remplit depuis cette archive (`pokedex:load --if-empty`), sans PokéAPI. L'image de production l'embarque quand elle est là ; sans elle, l'image importe le Pokédex depuis PokéAPI à son premier démarrage.
