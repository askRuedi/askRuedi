<p align="center">
  <img src="design/mark.svg" alt="" width="96">
</p>

<h1 align="center">askRuedi</h1>

<p align="center">
  <a href="https://github.com/askRuedi/askRuedi/actions/workflows/ci.yml"><img src="https://github.com/askRuedi/askRuedi/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI"></a>
  <a href="https://sonarcloud.io/summary/overall?id=askRuedi_askRuedi&branch=master"><img src="https://sonarcloud.io/api/project_badges/measure?project=askRuedi_askRuedi&metric=alert_status" alt="Sonar quality gate"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/askRuedi/askRuedi"><img src="https://api.scorecard.dev/projects/github.com/askRuedi/askRuedi/badge" alt="OpenSSF Scorecard"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-15803D" alt="MIT licence"></a>
</p>

askRuedi ([askruedi.com](https://askruedi.com)) is an open-source, AI-native software and
enterprise architecture tool. It manages C4 models, per workspace, through a web app, a
REST API and an MCP server for AI agents: people, software systems, containers and
components, the relationships between them, named groups, and the deployment of the
software per environment. Views turn the model into saved C4 diagrams.

![The Model module: the model tree, an overview and the details of a software system](docs/screenshot.png)

## Run it

```shell
docker run -d --name ruedi -p 127.0.0.1:8844:8844 -v ruedi-data:/data ghcr.io/askruedi/askruedi:edge
```

Then open <http://localhost:8844>. With no configuration Ruedi keeps its data in a SQLite
file on the `ruedi-data` volume.

A new install, on a new database, starts with one workspace, Acme Corp: a showcase of what
Model and Views can do; an existing install is not touched. Change it or delete it as you
like; once deleted, it does not come back.

Ruedi has no login yet. The command above publishes it on `127.0.0.1` only; do not expose
it to a network you do not trust.

The image is built for `linux/amd64` and `linux/arm64` and published to the GitHub
Container Registry by [CI](.github/workflows/ci.yml):

| Tag | What |
| --- | --- |
| `edge` | the current `master` branch |
| `latest` | the latest release |
| `1.2.3`, `1.2` | a release, from the git tag `v1.2.3` |

Each release also has a signed archive of the application on the
[releases page](https://github.com/askRuedi/askRuedi/releases); [SECURITY.md](SECURITY.md#verifying-a-release)
shows how to verify it.

Without Docker, on Java 25:

```shell
./gradlew :backend:build -Dquarkus.package.jar.type=uber-jar
java -jar backend/build/*-runner.jar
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
claude mcp add --transport http ruedi http://localhost:8844/mcp
```

## Views

A view is a saved C4 diagram of a workspace's model. There are four kinds: system landscape,
system context, container diagram and component diagram. Deployment views are not built yet.

- **Smart add.** A new view starts with what C4 says belongs on it, for example every
  container of a software system and the people and systems around them. The cards are
  arranged for you, on the server, with the Eclipse Layout Kernel. You can move them, add
  elements, remove them, or arrange them anew.
- **The notice.** A view never changes by itself. When the model moves on, the view says
  what now fits and is not on it, and what no longer fits, and waits for you to add,
  remove or dismiss. A card left beside its own ancestor can only be removed.
- **Drawing on the canvas.** Drag from a connection point of one card to one of another and
  the relationship is created in the model, through Model's own rules. Which relationships
  a view shows is never stored: it follows from the model. The view keeps where the cards
  are and which side of a card a line attaches to.
- **In the app.** Views is the second entry in the rail, next to Model. Model's inspector
  has a Views section for each element, and a software system's or a container's card can
  zoom in to the view one level deeper. Elements take C4-PlantUML's colours, everywhere:
  the colour follows from the C4 type and from whether the element is external, and a
  legend on each view lists the kinds on it.
- **For agents.** The same is possible over MCP with `view_list`, `view_get`, `view_create`,
  `view_update`, `view_delete`, `view_add_elements`, `view_remove_elements`,
  `view_move_elements`, `view_arrange`, `view_catch_up` and `view_set_attachment`.
  `modeling_guide` says what each kind shows. Relationships are created with Model's tools.
  The REST API is under `/api/workspaces/{workspace}/views`.

Ruedi ships the Eclipse Layout Kernel and the libraries it needs under their own licences:
see `THIRD-PARTY-NOTICES.md`.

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
| `ruedi.http.port` | `RUEDI_HTTP_PORT` | `8844` | listen port |
| `ruedi.showcase.enabled` | `RUEDI_SHOWCASE_ENABLED` | `true` | whether a new install starts with the Acme Corp workspace |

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

A key Ruedi does not know stops startup and is named in the message. Supported databases:
SQLite, MySQL 8.4 or later, PostgreSQL 16 or later. The schema is created and upgraded at
startup.

## Develop

Java 25 is required; Node is downloaded by the build.

```shell
./gradlew :backend:quarkusDev              # live reload for backend and frontend
./gradlew :backend:test                    # tests against SQLite
backend/scripts/test-databases.sh up       # start MySQL and PostgreSQL for the next two
./gradlew :backend:test -Pdb=mysql
./gradlew :backend:test -Pdb=postgres
backend/scripts/test-databases.sh down
```

To build the Docker image yourself:

```shell
./gradlew :backend:build
docker build -f backend/src/main/docker/Dockerfile.jvm -t ruedi backend
```

| Directory | Holds |
| --- | --- |
| `backend/` | the server: one Gradle project (Kotlin, Quarkus). It builds the frontend through Quinoa and serves it at `/`. |
| `frontend/` | the React app. A Gradle subproject with no build logic of its own. |
| `docs/` | the concept and design references |

Inside the backend, the package `com.askruedi.core` holds configuration, the database layer,
workspaces and the error, paging and MCP conventions. `com.askruedi.model` is the Model
module: the elements of a C4 model (people, software systems, containers, components and
the deployment kinds), relationships, groups and deployment environments, with their REST
resources and MCP tools. `com.askruedi.views` is the Views module beside it: saved diagrams,
smart add, arranging, with REST resources and MCP tools too. Model never depends on Views.
Later modules become packages beside them.

Migrations live in `backend/src/main/resources/db/migration/{sqlite,mysql,postgres}`. A
migration is written once per database, with the same file name in all three folders.

## Contributing

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to set up, the
rules of the project and what a pull request needs. Everyone taking part is expected to
follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE)
