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
[Configuration](docs/configuration.md) ·
[Roadmap](#roadmap) ·
[Contributing](CONTRIBUTING.md)

</div>

## What it is

askRuedi ([askruedi.com](https://askruedi.com)) is a self-hosted architecture management
suite. It keeps one model of your architecture per workspace, and diagrams, decisions and
audits all read from it. AI agents are first-class users: whatever you can do in the web
app, an agent can do over MCP.

It starts with [C4](https://c4model.com) modelling. More is on the [roadmap](#roadmap).

## Quick start

```shell
docker run -d --name ruedi \
  -p 127.0.0.1:8080:8080 \
  -v ruedi-data:/data \
  ghcr.io/askruedi/askruedi:latest
```

Open <http://localhost:8844>. You start with a showcase workspace, Acme Corp, to explore.

Connect an agent, for example Claude Code:

```shell
claude mcp add --transport http ruedi http://localhost:8080/mcp
```

Data lives in SQLite by default; MySQL and PostgreSQL are supported. See
[configuration](docs/configuration.md).

## Features

### Model

- People, software systems, containers and components, with their relationships and groups
- Deployment: environments, nodes and what runs on them
- Model health: what your model and diagrams fall short of

![The Model module](docs/screenshot-model.png)

### Views

- System landscape, system context, container and component diagrams
- New diagrams start with what C4 says belongs on them, already arranged
- Diagrams tell you when the model has moved on; they never change by themselves
- Draw a line on the canvas and the relationship lands in the model

![A system landscape view](docs/screenshot-views.png)

### Agents

Everything above is available over MCP at `/mcp` and REST at `/api`.

## Roadmap

- [x] Model
- [x] Views
- [ ] Deployment views
- [ ] Architecture decision records
- [ ] Technology management, intelligence and radar
- [ ] Architecture audits
- [ ] Login and permissions

## Development

Java 25 is required.

```shell
./gradlew :backend:quarkusDev   # run with live reload
./gradlew :backend:test         # run the tests
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the rest. Contributions are welcome; please follow
the [Code of Conduct](CODE_OF_CONDUCT.md) and report vulnerabilities as described in
[SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Third-party licences: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
