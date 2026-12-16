# Development image of the web app: the Vite dev server. The code is mounted at runtime (see compose.dev.yaml).
FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4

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
