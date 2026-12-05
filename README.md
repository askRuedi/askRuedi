# ruedi

ruedi (askruedi.com) is an open-source, AI-native software and enterprise architecture tool.
This first version manages the people and software systems of a C4 model, per workspace,
through a web app, a REST API and an MCP server for AI agents.

## Run it

```shell
./gradlew :app:build
docker build -f app/src/main/docker/Dockerfile.jvm -t ruedi .
docker run -d --name ruedi -p 127.0.0.1:8080:8080 -v ruedi-data:/data ruedi
```

Then open <http://localhost:8080>. With no configuration ruedi keeps its data in a SQLite
file on the `ruedi-data` volume.

ruedi has no login yet. The command above publishes it on `127.0.0.1` only; do not expose
it to a network you do not trust.

Without Docker, on Java 25:

```shell
./gradlew :app:build -Dquarkus.package.jar.type=uber-jar
java -jar app/build/app-*-runner.jar
```

## What it serves

| Path | What |
| --- | --- |
| `/` | the web app |
| `/admin` | an admin view of every entity |
| `/api` | the REST API; its OpenAPI document is at `/api/openapi` |
| `/mcp` | the MCP server (Streamable HTTP) |
| `/q/health` | health checks |

Connect an agent, for example Claude Code:

```shell
claude mcp add --transport http ruedi http://localhost:8080/mcp
```

## Configuration

Set environment variables, or put the same keys in a yml file. An environment variable
beats the yml file, which beats the defaults.

| Key | Environment variable | Default | Meaning |
| --- | --- | --- | --- |
| `ruedi.db.kind` | `RUEDI_DB_KIND` | `sqlite` | `sqlite`, `mysql` or `postgres` |
| `ruedi.db.path` | `RUEDI_DB_PATH` | `./data/ruedi.db` | SQLite file |
| `ruedi.db.host` | `RUEDI_DB_HOST` | `localhost` | MySQL, PostgreSQL |
| `ruedi.db.port` | `RUEDI_DB_PORT` | 3306 or 5432 | MySQL, PostgreSQL |
| `ruedi.db.name` | `RUEDI_DB_NAME` | `ruedi` | database name |
| `ruedi.db.username` | `RUEDI_DB_USERNAME` | none | |
| `ruedi.db.password` | `RUEDI_DB_PASSWORD` | none | |
| `ruedi.db.url` | `RUEDI_DB_URL` | none | a full JDBC URL; overrides host, port and name |
| `ruedi.db.pool-size` | `RUEDI_DB_POOL_SIZE` | 4 for SQLite, else 10 | connections |
| `ruedi.mcp.enabled` | `RUEDI_MCP_ENABLED` | `true` | switches the MCP server off; `/mcp` then answers 404 |
| `ruedi.http.host` | `RUEDI_HTTP_HOST` | `0.0.0.0` | listen address |
| `ruedi.http.port` | `RUEDI_HTTP_PORT` | `8080` | listen port |

The yml file is the first of: the path in `RUEDI_CONFIG`, `./ruedi.yml`, `./config/ruedi.yml`.

```yaml
ruedi:
  db:
    kind: postgres
    host: db.internal
    username: ruedi
    password: change-me
  mcp:
    enabled: false
```

A key ruedi does not know stops startup and is named in the message. Supported databases:
SQLite, MySQL 8.4 or later, PostgreSQL 16 or later. The schema is created and upgraded at
startup.

## Develop

Java 25 is required; Node is downloaded by the build.

```shell
./gradlew :app:quarkusDev          # live reload for backend and UI
./gradlew :app:test                # tests against SQLite
scripts/test-databases.sh up       # start MySQL and PostgreSQL for the next two
./gradlew :app:test -Pdb=mysql
./gradlew :app:test -Pdb=postgres
scripts/test-databases.sh down
(cd ui && npm test)                # UI unit tests
./gradlew :app:build && (cd ui && npm run test:e2e)   # browser test against the built application
```

The UI has its own notes in `ui/README.md`.

| Directory | Holds |
| --- | --- |
| `core/` | configuration, database layer, workspaces, error and paging conventions, MCP plumbing |
| `model/` | the Model module: people and software systems, with their REST resources and MCP tools |
| `app/` | the Quarkus application that assembles the modules and bundles the UI |
| `ui/` | the React app |
| `docs/` | the concept and design references |

Each module owns its tables and ships its own migrations under
`src/main/resources/db/migration/{sqlite,mysql,postgres}`. A migration is written once per
database, with the same file name in all three folders.
