#!/bin/sh
set -eu

lock_file="/app/package-lock.json"
stamp_file="/app/node_modules/.package-lock.sha256"

if [ ! -f "$lock_file" ]; then
  echo "Missing $lock_file; cannot synchronize frontend dependencies." >&2
  exit 1
fi

mkdir -p /app/node_modules /app/.next
current_hash="$(sha256sum "$lock_file" | awk '{print $1}')"
installed_hash=""

if [ -f "$stamp_file" ]; then
  installed_hash="$(cat "$stamp_file")"
fi

if [ "$current_hash" != "$installed_hash" ] || [ ! -x /app/node_modules/.bin/next ]; then
  echo "package-lock.json changed; synchronizing frontend dependencies..."
  npm ci --no-audit --no-fund
  printf '%s\n' "$current_hash" > "$stamp_file"
  find /app/.next -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
fi

exec "$@"
