#!/bin/sh
# Installs the dependencies when package-lock.json changed since the last install, then starts the command.
set -eu

lock_hash=$(sha256sum package-lock.json | cut -d ' ' -f 1)
installed_hash=$(cat node_modules/.lock-hash 2>/dev/null || true)

if [ "$lock_hash" != "$installed_hash" ]; then
  # node_modules is a volume: empty it instead of letting npm remove the folder itself.
  find node_modules -mindepth 1 -delete
  npm ci --no-audit --no-fund
  echo "$lock_hash" > node_modules/.lock-hash
fi

exec "$@"
