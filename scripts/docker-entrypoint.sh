#!/bin/sh
set -e

if [ "${AUTO_DB_MIGRATE:-true}" = "true" ]; then
  echo "[nlams-web] Running database migrations..."
  node /app/dist-db/migrate.cjs
fi

if [ "${AUTO_DB_SEED:-if-empty}" = "true" ]; then
  echo "[nlams-web] Running seed script..."
  node /app/dist-db/seed.cjs
elif [ "${AUTO_DB_SEED:-if-empty}" = "if-empty" ]; then
  USER_COUNT=$(node -e "
    const { Pool } = require('pg');
    const p = new Pool({ connectionString: process.env.DATABASE_URL });
    p.query('SELECT COUNT(*)::int AS cnt FROM users')
      .then((r) => { console.log(r.rows[0]?.cnt ?? 0); return p.end(); })
      .catch(() => { console.log('0'); return p.end(); });
  ")
  if [ "$USER_COUNT" = "0" ]; then
    echo "[nlams-web] Empty users table detected; running initial seed..."
    node /app/dist-db/seed.cjs
  else
    echo "[nlams-web] Database already seeded ($USER_COUNT users)."
  fi
fi

echo "[nlams-web] Starting Next.js standalone server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec node /app/server.js
