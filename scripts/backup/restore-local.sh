#!/usr/bin/env bash
# Loads a copy made by backup-db.sh into a NEW database on this computer, to look at it or to check that the copy
# works. Never touches Neon: the target must be on localhost and must not exist yet.
#
#   bash scripts/backup/restore-local.sh ~/codov/backups/codov_2026-12-07_1000.dump codov_restore
#
# Then: DATABASE_URL=postgresql://<you>@localhost:5432/codov_restore npm run dev (or open it in psql).
set -euo pipefail

file=${1:?Укажите файл .dump}
name=${2:?Укажите имя новой локальной базы, например codov_restore}
host=${PGHOST:-localhost}
case "$host" in localhost|127.0.0.1|::1) ;; *) echo "Только локальная база (localhost)." >&2; exit 1 ;; esac
[[ "$name" =~ ^[a-z_][a-z0-9_]*$ ]] || { echo "Имя базы: латиница, цифры и _." >&2; exit 1; }

if psql -h "$host" -d postgres -Atc "select 1 from pg_database where datname = '$name'" | grep -q 1; then
  echo "База $name уже есть. Выберите другое имя: эта команда ничего не перезаписывает." >&2
  exit 1
fi

createdb -h "$host" "$name"
pg_restore -h "$host" --dbname="$name" --no-owner --no-privileges --exit-on-error "$file"
users=$(psql -h "$host" -d "$name" -Atc 'select count(*) from "User"')
lessons=$(psql -h "$host" -d "$name" -Atc 'select count(*) from "Submission"')
echo "Готово: база $name на $host. Пользователей: $users, сданных работ: $lessons."
echo "Сайт на ней: DATABASE_URL=postgresql://$(whoami)@$host:5432/$name npm run dev"
