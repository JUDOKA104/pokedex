# syntax=docker/dockerfile:1
# Production image of the Pokédex: Apache serves the built web app, the Symfony API and the media files.
# The data and the media made on the machine that builds it are inside (apps/api/data, apps/api/public/media):
# an empty database fills itself on the first start, without PokéAPI.
# Built by compose.yaml, which names the contexts api (apps/api) and web (apps/web).

# --- A digest of the code of the API: the web app asks for the answers of this version ---------------
# A browser then never mixes an answer cached before an update with the app that follows it.
FROM --platform=$BUILDPLATFORM alpine:3@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e AS api-version
COPY --from=api src /api/src
COPY --from=api config /api/config
RUN find /api -type f | sort | xargs sha256sum | sha256sum | cut -c 1-12 > /api-version

# --- The web app, built once: its JavaScript is the same on every platform ----------------------------
FROM --platform=$BUILDPLATFORM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS web-build
WORKDIR /web
COPY --from=web package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY --from=web index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json tsconfig.e2e.json ./
COPY --from=web public public
COPY --from=web src src
COPY --from=api-version /api-version /api-version
# Only the bundle: the types are checked before, by the quality checks of the web app (npm run qa).
RUN VITE_API_VERSION="$(cat /api-version)" npx vite build

# --- The dependencies of the API, without the tools of development -----------------------------------
FROM --platform=$BUILDPLATFORM composer:2@sha256:872f2298b722b665f5f3e6d8589d77fdc37f509da946e6835e59d08b86d0f9d6 AS vendor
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
FROM php:8.6-apache@sha256:17e914da4f48db2a395f3a9e69206cd311b2d8dfdebc802477a31a69a246ecff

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

# The code and the compiled container belong to root: www-data, which runs PHP, only writes the cache pools.
# A flaw that lets it write a file can then not replace the code it runs.
# The address only names the server version: the warmup never connects to a database.
RUN DATABASE_URL='postgresql://build@localhost/pokedex?serverVersion=18' php bin/console cache:warmup \
    && mkdir -p var/cache/prod/pools var/log var/share \
    && chown -R www-data:www-data var/cache/prod/pools var/log var/share

EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=120s --start-interval=1s \
    CMD ["curl", "--fail", "--silent", "--output", "/dev/null", "http://localhost:8080/api/health"]

ENTRYPOINT ["entrypoint"]
CMD ["apache2-foreground"]
