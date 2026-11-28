#!/usr/bin/env bash
# Khởi động PostgreSQL nhúng + dev server cho Ultra Study AI (Lumi)
# Dùng: ./run-local.sh
set -euo pipefail

cd "$(dirname "$0")"

PGBIN="$PWD/node_modules/@embedded-postgres/linux-x64/native/bin"
export LD_LIBRARY_PATH="$PWD/node_modules/@embedded-postgres/linux-x64/native/lib"
PGDATA=/tmp/pgdata

# 1. Cài dependencies nếu thiếu
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
  npm install --no-save --no-audit --no-fund embedded-postgres
fi

# 2. Tạo và bật PostgreSQL nếu chưa chạy
if ! "$PGBIN/pg_ctl" -D "$PGDATA" status >/dev/null 2>&1; then
  if [ ! -d "$PGDATA" ]; then
    "$PGBIN/initdb" -D "$PGDATA" -U postgres --auth=trust -E UTF8 --locale=C
  fi
  "$PGBIN/pg_ctl" -D "$PGDATA" \
    -o "-p 5432 -k /tmp -c listen_addresses=127.0.0.1" \
    -l /tmp/pg.log start
  sleep 2
  node -e "
    const {Client}=require('pg');
    (async () => {
      const c = new Client({host:'127.0.0.1', port:5432, user:'postgres', database:'postgres'});
      await c.connect();
      const r = await c.query(\"select 1 from pg_database where datname='app_db'\");
      if (!r.rowCount) { await c.query('create database app_db'); console.log('Đã tạo database app_db'); }
      await c.end();
    })().catch(e => { console.error(e.message); process.exit(1); });
  "
fi

# 3. Tạo file .env nếu chưa có
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's|^DATABASE_URL=.*|DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db|' .env
  echo "Đã tạo .env (thêm AI_API_KEY nếu muốn bật AI)"
fi

# 4. Tạo bảng nếu database còn trống
TABLES=$(node -e "
  const {Client}=require('pg');
  require('dotenv').config();
  (async () => {
    const c = new Client({connectionString: process.env.DATABASE_URL});
    await c.connect();
    const r = await c.query(\"select count(*)::int n from information_schema.tables where table_schema='public'\");
    console.log(r.rows[0].n);
    await c.end();
  })().catch(() => { console.log('0'); });
")
if [ "$TABLES" = "0" ]; then
  npx drizzle-kit push --force
fi

# 5. Chạy dev server, lắng nghe mọi interface để xem được từ trình duyệt/điện thoại
echo "→ Mở http://localhost:3000 (hoặc IP máy trong cùng Wi-Fi)"
exec npm run dev -- -H 0.0.0.0 -p 3000
