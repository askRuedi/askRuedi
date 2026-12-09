<div align="center">

<img src="design/mark.svg" alt="askRuedi" width="96">

# askRuedi

**Open-source, AI-native architecture management.**<br>
Model your software once. Draw it, query it and let your agents work on it.

[![CI](https://github.com/askRuedi/askRuedi/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/askRuedi/askRuedi/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/askRuedi/askRuedi?color=15803D)](https://github.com/askRuedi/askRuedi/releases/latest)
[![Sonar quality gate](https://sonarcloud.io/api/project_badges/measure?project=askRuedi_askRuedi&metric=alert_status)](https://sonarcloud.io/summary/overall?id=askRuedi_askRuedi&branch=master)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/askRuedi/askRuedi/badge)](https://scorecard.dev/viewer/?uri=github.com/askRuedi/askRuedi)
[![MIT licence](https://img.shields.io/badge/licence-MIT-15803D)](LICENSE)

[Quick start](#quick-start) ·
[Features](#features) ·
[Agents](#for-agents) ·
[Configuration](#configuration) ·
[Roadmap](#roadmap) ·
[Contributing](#contributing)

</div>

## What it is

askRuedi ([askruedi.com](https://askruedi.com)) is a self-hosted architecture management
suite for software and enterprise architects. It keeps one model of your architecture per
workspace, and everything else reads from it: the diagrams today, and decisions, technology
and audits as the suite grows.

AI agents are first-class users. Whatever a person can do in the web app, an agent can do
over [MCP](https://modelcontextprotocol.io): the same services and the same rules, behind a
second front door.

The first module is [C4](https://c4model.com) modelling: the model and its diagrams. See
the [roadmap](#roadmap) for what comes next.

## Quick start

```shell
docker run -d --name ruedi \
  -p 127.0.0.1:8080:8080 \
  -v ruedi-data:/data \
  ghcr.io/askruedi/askruedi:latest
```

Open <http://localhost:8080>. A new install starts with one workspace, **Acme Corp**: a
fictional online retailer that shows what Ruedi can do. Change it or delete it as you like;
once deleted, it does not come back.

With no configuration Ruedi keeps its data in a SQLite file on the `ruedi-data` volume.
MySQL and PostgreSQL are a [setting](#configuration) away.

## Features

### Model

Everything C4 describes outside of diagrams, in one place per workspace.

- **The elements of C4.** People, software systems, containers and components, with the
  relationships between them and named groups.
- **Deployment.** Environments, deployment nodes, infrastructure nodes and the instances of
  software systems and containers that run on them.
- **One model, many readers.** The model tree, the lists of all elements and all
  relationships, every diagram and every agent read the same data.

![The Model module: the model tree, the overview of a software system and its details](docs/screenshot-model.png)

### Views

A view is a saved C4 diagram of a workspace's model: system landscape, system context,
container or component.

- **Smart add.** A new view starts with what C4 says belongs on it, for example every
  container of a software system and the people and systems around them. The cards are
  arranged for you with the Eclipse Layout Kernel; move them, add or remove elements, or
  arrange them anew.
- **Views never drift silently.** A view does not change by itself. When the model moves
  on, the view says what now fits and is not on it, and what no longer fits, and waits for
  you to add, remove or dismiss.
- **Draw to model.** Drag from one card to another and the relationship is created in the
  model, under the model's own rules. A view stores where the cards are, never which
  relationships exist: that follows from the model.
- **C4 colours, everywhere.** An element's colour follows from its C4 type and whether it
  is external, in C4-PlantUML's palette, with a legend on each view.
- **Zoom in.** A software system's or a container's card opens the view one level deeper.

![A system landscape view of the Acme Corp showcase workspace](docs/screenshot-views.png)

### For agents

The MCP server at `/mcp` (Streamable HTTP) offers what the web app offers: tools for
workspaces, elements, relationships, groups, environments and views, and a `modeling_guide`
that tells an agent how C4 is meant to be used. Connect Claude Code, for example:

```shell
claude mcp add --transport http ruedi http://localhost:8080/mcp
```

Then ask it to model the system you are working on, or to draw the container diagram.

### What it serves

| Path | What |
| --- | --- |
| `/` | the web app |
| `/admin` | an admin view of every entity |
| `/api` | the REST API; its OpenAPI document is at `/api/openapi` |
| `/mcp` | the MCP server; can be [switched off](#configuration) |
| `/q/health` | health checks |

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

## Releases

Ruedi follows [semantic versioning](https://semver.org). A git tag `v1.2.3` is a release:
[CI](.github/workflows/ci.yml) builds it, publishes the image for `linux/amd64` and
`linux/arm64` to the GitHub Container Registry and attaches a signed archive of the
application to the [releases page](https://github.com/askRuedi/askRuedi/releases).
[SECURITY.md](SECURITY.md#verifying-a-release) shows how to verify it.

| Image tag | What |
| --- | --- |
| `latest` | the latest release |
| `1.2.3`, `1.2` | a release, and the latest patch of a minor version |
| `edge` | the current `master` branch |

## Roadmap

Ruedi is modular. Each module builds on the model, and each is as usable over MCP as in the
web app.

| Module | What | Status |
| --- | --- | --- |
| **Model** | the C4 model: elements, relationships, groups, deployment | available |
| **Views** | system landscape, system context, container and component diagrams | available |
| Deployment views | diagrams of what runs where, per environment | planned |
| ADR | architecture decision records, linked to the elements they are about | planned |
| Technology | technology management, intelligence and a technology radar | planned |
| Audits | architecture audits against the model | planned |
| Login and permissions | users, roles and access per workspace | planned |

Ideas and use cases are welcome in the
[issues](https://github.com/askRuedi/askRuedi/issues).

## Development

Java 25 is required; Node is downloaded by the build.

```shell
./gradlew :backend:quarkusDev              # live reload for backend and frontend
./gradlew :backend:test                    # tests against SQLite
backend/scripts/test-databases.sh up       # start MySQL and PostgreSQL for the next two
./gradlew :backend:test -Pdb=mysql
./gradlew :backend:test -Pdb=postgres
backend/scripts/test-databases.sh down
```

To run without Docker, or to build the image yourself:

```shell
./gradlew :backend:build
java -jar backend/build/quarkus-app/quarkus-run.jar
docker build -f backend/src/main/docker/Dockerfile.jvm -t ruedi backend
```

| Directory | Holds |
| --- | --- |
| `backend/` | the server: Kotlin on Quarkus. It builds the frontend through Quinoa and serves it at `/`. |
| `frontend/` | the React app: Vite, TypeScript, Tailwind, shadcn |
| `docs/` | the concept and design references |
| `design/` | the logo and the visual design |

The backend is one Gradle project with a package per module: `com.askruedi.core` is the
shared kernel, `com.askruedi.model` and `com.askruedi.views` are the modules, each with its
REST resources and MCP tools. Model never depends on Views.
[CONTRIBUTING.md](CONTRIBUTING.md) has the rules of the project.

## Contributing

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to set up, the
rules of the project and what a pull request needs. Everyone taking part is expected to
follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

Ruedi has no login yet, which is why the quick start publishes it on `127.0.0.1` only. Keep
it on a network you trust until login and permissions arrive.

## Licence

[MIT](LICENSE). Ruedi ships the Eclipse Layout Kernel and the libraries it needs under
their own licences: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
