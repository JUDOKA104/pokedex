# Development image of the API: PHP 8.5 behind Apache. The code is mounted at runtime (see compose.dev.yaml).
FROM php:8.6-apache@sha256:17e914da4f48db2a395f3a9e69206cd311b2d8dfdebc802477a31a69a246ecff

COPY --from=ghcr.io/mlocati/php-extension-installer:latest /usr/bin/install-php-extensions /usr/local/bin/
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer

# Only what the API needs: compiling an extension is the slowest step of the build.
# unzip lets Composer extract the packages, without compiling the zip extension.
RUN install-php-extensions pdo_pgsql \
    && apt-get update \
    && apt-get install --yes --no-install-recommends acl unzip \
    && rm -rf /var/lib/apt/lists/* \
    && cp "$PHP_INI_DIR/php.ini-development" "$PHP_INI_DIR/php.ini" \
    && echo 'expose_php = Off' > "$PHP_INI_DIR/conf.d/security.ini"

ENV COMPOSER_ALLOW_SUPERUSER=1
WORKDIR /app

# Dependencies are part of the image: a new vendor volume starts with them (see compose.dev.yaml),
# so the install at start only checks them. This layer is rebuilt only when composer.lock changes.
COPY --from=api composer.json composer.lock symfony.lock ./
RUN composer install --no-scripts --no-interaction --no-progress \
    && composer clear-cache

COPY apache.conf /etc/apache2/sites-available/000-default.conf
RUN a2enmod brotli headers
COPY --chmod=755 entrypoint.sh /usr/local/bin/entrypoint

ENTRYPOINT ["entrypoint"]
CMD ["apache2-foreground"]
