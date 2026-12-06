#!/usr/bin/env bash
# Starts or stops the MySQL and PostgreSQL that `./gradlew :backend:test -Pdb=mysql|postgres` expects.
#   scripts/test-databases.sh up      scripts/test-databases.sh down
set -euo pipefail
case "${1:-up}" in
  up)
    docker run -d --name ruedi-test-mysql -p 127.0.0.1:13306:3306 \
      -e MYSQL_ROOT_PASSWORD=ruedi-test -e MYSQL_DATABASE=ruedi mysql:8.4 >/dev/null
    docker run -d --name ruedi-test-postgres -p 127.0.0.1:15432:5432 \
      -e POSTGRES_PASSWORD=ruedi-test -e POSTGRES_DB=ruedi postgres:16 >/dev/null
    echo "waiting for the databases..."
    until docker exec ruedi-test-mysql mysql -uroot -pruedi-test -e 'select 1' ruedi >/dev/null 2>&1; do sleep 2; done
    until docker exec ruedi-test-postgres pg_isready -U postgres -d ruedi >/dev/null 2>&1; do sleep 1; done
    echo "ready: mysql on 13306, postgres on 15432"
    ;;
  down)
    docker rm -fv ruedi-test-mysql ruedi-test-postgres >/dev/null 2>&1 || true
    echo "removed"
    ;;
  *) echo "usage: $0 up|down" >&2; exit 2 ;;
esac
