# Development image of the web app: the Vite dev server. The code is mounted at runtime (see compose.dev.yaml).
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f

WORKDIR /app

# Dependencies are part of the image: a new node_modules volume starts with them (see compose.dev.yaml),
# and the hash tells the entrypoint they match package-lock.json. Rebuilt only when the lock changes.
COPY --from=web package.json package-lock.json ./
RUN npm ci --no-audit --no-fund \
    && npm cache clean --force \
    && sha256sum package-lock.json | cut -d ' ' -f 1 > node_modules/.lock-hash

COPY --chmod=755 entrypoint.sh /usr/local/bin/entrypoint

ENTRYPOINT ["entrypoint"]
CMD ["npm", "run", "dev"]
