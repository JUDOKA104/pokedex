# syntax=docker/dockerfile:1
# Production image of the Pokédex: Apache serves the built web app, the Symfony API and the media files.
# The data and the media made on the machine that builds it are inside (apps/api/data, apps/api/public/media):
# an empty database fills itself on the first start, without PokéAPI.
# Built by compose.yaml, which names the contexts api (apps/api) and web (apps/web).

# --- A digest of the code of the API: the web app asks for the answers of this version ---------------
# A browser then never mixes an answer cached before an update with the app that follows it.
FROM --platform=$BUILDPLATFORM alpine:3 AS api-version
COPY --from=api src /api/src
COPY --from=api config /api/config
RUN find /api -type f | sort | xargs sha256sum | sha256sum | cut -c 1-12 > /api-version

# --- The web app, built once: its JavaScript is the same on every platform ----------------------------
FROM --platform=$BUILDPLATFORM node:24-alpine AS web-build
WORKDIR /web
COPY --from=web package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --from=web index.html tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts ./
COPY --from=web public public
COPY --from=web src src
COPY --from=api-version /api-version /api-version
RUN VITE_API_VERSION="$(cat /api-version)" npm run build

# --- The dependencies of the API, without the tools of development -----------------------------------
FROM --platform=$BUILDPLATFORM composer:2 AS vendor
WORKDIR /app
COPY --from=api composer.json composer.lock symfony.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-progress --no-interaction
COPY --from=api .env ./
COPY --from=api src src
# One class map, and the settings of .env compiled once: nothing to look up on each request.
RUN composer dump-autoload --no-dev --classmap-authoritative \
    && composer dump-env prod \
    && rm .env

# --- The image: PHP 8.5 behind Apache ----------------------------------------------------------------
FROM php:8.5-apache

COPY --from=ghcr.io/mlocati/php-extension-installer:2 /usr/bin/install-php-extensions /usr/local/bin/

# Port 8080: the container needs no right to open the ports below 1024 (compose.yaml drops them all).
RUN install-php-extensions pdo_pgsql \
    && rm /usr/local/bin/install-php-extensions \
    && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && a2enmod brotli headers \
    && a2disconf other-vhosts-access-log \
    && echo 'Listen 8080' > /etc/apache2/ports.conf

COPY php.ini "$PHP_INI_DIR/conf.d/zz-pokedex.ini"
COPY apache.conf /etc/apache2/sites-available/000-default.conf
COPY --chmod=755 entrypoint.sh /usr/local/bin/entrypoint

ENV APP_ENV=prod \
    APP_DEBUG=0
WORKDIR /app

# From the slowest to change to the fastest: the media and the data first, the code last.
COPY --from=api public public
COPY --from=api data data
COPY --from=vendor /app/vendor vendor
COPY --from=vendor /app/.env.local.php ./
COPY --from=api composer.json ./
COPY --from=api bin/console bin/console
COPY --from=api config config
COPY --from=api src src
COPY --from=web-build /web/dist public

# The code belongs to root: www-data, which runs PHP, can only write its cache.
# The address only names the server version: the warmup never connects to a database.
RUN DATABASE_URL='postgresql://build@localhost/pokedex?serverVersion=18' php bin/console cache:warmup \
    && chown -R www-data:www-data var

EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=120s --start-interval=1s \
    CMD ["curl", "--fail", "--silent", "--output", "/dev/null", "http://localhost:8080/api/health"]

ENTRYPOINT ["entrypoint"]
CMD ["apache2-foreground"]
