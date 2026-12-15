#!/bin/sh
# Prepares the API before starting Apache: dependencies, write access to var/, and database migrations.
set -eu

composer install --no-interaction --no-progress

# Apache runs as www-data, console commands run as root: both must be able to write the cache and logs.
mkdir -p var
setfacl -R -m u:www-data:rwX -m u:root:rwX var
setfacl -dR -m u:www-data:rwX -m u:root:rwX var

php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

exec "$@"
