#!/bin/sh
# Starts the Pokédex: prepares the database, then starts Apache, which runs PHP as www-data.
# `console …` runs a command of Symfony instead, with the rights of the API, such as naming an administrator:
# docker compose run --rm app console app:user:admin sacha@example.com
# The secrets (compose.yaml) belong to root: the owner of the database changes the schema and the data, then
# PHP gets the API role, which can only read the Pokédex and write the accounts. PHP never sees the owner's
# password.
set -eu

SECRETS=/run/secrets/pokedex

secret() {
  if [ ! -s "$SECRETS/$1" ]; then
    echo "Missing $SECRETS/$1: start the Pokédex with its compose.yaml, which creates the secrets." >&2
    exit 1
  fi
  cat "$SECRETS/$1"
}

database_url() {
  echo "postgresql://$1:$2@${DATABASE_HOST:-database}:5432/pokedex?serverVersion=18&charset=utf8"
}

if [ "$1" = apache2-foreground ]; then
  APP_SECRET=$(secret app-secret)
  app_password=$(secret database-app)
  export APP_SECRET

  # A console command as www-data, with the rights of the owner of the database.
  as_owner() {
    DATABASE_URL=$(database_url pokedex "$(secret database-owner)") \
      setpriv --reuid=www-data --regid=www-data --clear-groups \
      php -d memory_limit=1G bin/console --no-interaction "$@"
  }

  # www-data can write the cache pools, which PHP runs as code: a file planted there by a flaw of the API would
  # run with the rights of the owner below. They are emptied first (by www-data, which owns them: root has lost
  # the right to touch the files of others, compose.yaml), before Apache starts; PHP fills them again.
  setpriv --reuid=www-data --regid=www-data --clear-groups find var/cache/prod/pools -mindepth 1 -delete

  as_owner doctrine:migrations:migrate --allow-no-migration
  APP_DATABASE_PASSWORD=$app_password as_owner database:app-role

  # An empty Pokédex is filled from the archive of the image, or else from PokéAPI.
  if [ -f data/pokedex.gz ]; then
    as_owner pokedex:load --if-empty
  elif ! as_owner pokeapi:import --if-empty; then
    echo 'PokéAPI did not answer: the Pokédex stays empty until the next start.' >&2
  fi

  # What expired is deleted: the counters of the rate limiters (one per address or email tried), and the
  # browsers remembered for 30 days that did not come back.
  as_owner cache:pool:prune
  as_owner dbal:run-sql "DELETE FROM rememberme_token WHERE lastused < now() - INTERVAL '30 days'"

  DATABASE_URL=$(database_url pokedex_app "$app_password")
  export DATABASE_URL
elif [ "$1" = console ]; then
  shift
  APP_SECRET=$(secret app-secret)
  DATABASE_URL=$(database_url pokedex_app "$(secret database-app)")
  export APP_SECRET DATABASE_URL
  exec setpriv --reuid=www-data --regid=www-data --clear-groups php bin/console "$@"
fi

exec "$@"
