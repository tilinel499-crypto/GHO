#!/bin/sh
set -eu

: "${GHO_EVIDENCE_DIRECTORY:=/var/data/gho/evidence}"
: "${GHO_BACKUP_DIRECTORY:=/var/data/gho/backups}"

mkdir -p "$GHO_EVIDENCE_DIRECTORY" "$GHO_BACKUP_DIRECTORY"
chown -R app:app /var/data/gho

exec gosu app java -XX:MaxRAMPercentage="${JAVA_MAX_RAM_PERCENTAGE:-65.0}" -jar /app/app.jar
