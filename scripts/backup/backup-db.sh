#!/usr/bin/env bash
# A copy of the production database (Neon) on this computer: one pg_dump file per run, the last 8 kept.
# Meant to run once a week (see docs/operations.md, «Weekly database copy»).
#
#   bash scripts/backup/backup-db.sh
#
# The connection string comes from BACKUP_DATABASE_URL or, when that is not set, from the macOS Keychain item
# «codov-neon-backup» (put there once, see the docs); it is never printed or written to a file. Use Neon's
# direct (not «-pooler») address, best of a read-only role. The copy holds personal data (names, phones, work):
# it goes to ~/codov/backups (outside the repository, which is public), readable only by you.
set -euo pipefail

url=${BACKUP_DATABASE_URL:-}
if [ -z "$url" ] && command -v security >/dev/null; then
  url=$(security find-generic-password -s codov-neon-backup -w 2>/dev/null || true)
fi
if [ -z "$url" ]; then
  echo "Нет строки подключения: задайте BACKUP_DATABASE_URL или положите её в Связку ключей (codov-neon-backup)." >&2
  exit 1
fi
dir=${BACKUP_DIR:-$HOME/codov/backups}
keep=${BACKUP_KEEP:-8}
umask 077
mkdir -p "$dir"

# pg_dump must be at least the server's version (Neon shows it in Settings → General)
server=$(psql "$url" -Atc "show server_version_num" 2>/dev/null) || { echo "Не удалось подключиться к базе (проверьте строку и интернет)." >&2; exit 1; }
client=$(pg_dump --version | sed -E 's/[^0-9]*([0-9]+).*/\1/')
if [ "$((server / 10000))" -gt "$client" ]; then
  echo "pg_dump $client старше сервера $((server / 10000)): brew install postgresql@$((server / 10000)) и добавьте его bin в PATH." >&2
  exit 1
fi

stamp=$(date +%Y-%m-%d_%H%M)
file="$dir/codov_$stamp.dump"
# Custom format: compressed, restores table by table; no owners or grants (Neon's roles don't exist locally)
pg_dump --dbname="$url" --format=custom --no-owner --no-privileges --file="$file.part"
mv "$file.part" "$file"

# A quick look that the file is whole: the list of what it holds
tables=$(pg_restore --list "$file" | grep -c " TABLE DATA ") || true
echo "Готово: $file ($(du -h "$file" | cut -f1), таблиц с данными: $tables)"

# Only the newest $keep copies stay
ls -1t "$dir"/codov_*.dump 2>/dev/null | tail -n +"$((keep + 1))" | while read -r old; do rm -f "$old"; done
