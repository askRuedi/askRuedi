<div align="center">

<img src="design/mark.svg" alt="askRuedi" width="96">

# askRuedi

**Open-source, AI-native architecture management.**<br>
Model your software once. Draw it, query it and let your agents work on it.

[![CI](https://github.com/askRuedi/askRuedi/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/askRuedi/askRuedi/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/askRuedi/askRuedi?color=1168BD)](https://github.com/askRuedi/askRuedi/releases/latest)
[![Sonar quality gate](https://sonarcloud.io/api/project_badges/measure?project=askRuedi_askRuedi&metric=alert_status)](https://sonarcloud.io/summary/overall?id=askRuedi_askRuedi&branch=master)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/askRuedi/askRuedi/badge)](https://scorecard.dev/viewer/?uri=github.com/askRuedi/askRuedi)
[![MIT licence](https://img.shields.io/badge/licence-MIT-1168BD)](LICENSE)

[Quick start](#quick-start) ·
[Features](#features) ·
[Configuration](docs/configuration.md) ·
[Roadmap](#roadmap) ·
[Contributing](CONTRIBUTING.md)

</div>

## What it is

[askRuedi](https://askruedi.com) is an open architecture management suite for collaborative and
agentic software, systems and solution architecture beyond boxes and arrows. It maintains a **structured, consistent
model** of your architecture per workspace and provides **diagram**, **technology**, **decision** and **audit**
management for humans and AI agents through the bundled MCP server and agent skills.

The project builds on established standards like [C4 Diagrams](https://c4model.com/),
[MADR Decision Records](https://github.com/adr/madr) and the [Zalando Tech Radar](https://github.com/zalando/tech-radar)
based on the [Thoughtworks Method](https://www.thoughtworks.com/radar). See the [roadmap](#roadmap).

## Quick start

```shell
docker run -d --name ruedi \
  -p 127.0.0.1:8844:8844 \
  -v ruedi-data:/data \
  ghcr.io/askruedi/askruedi:latest
```

Open <http://localhost:8844>. You start with two showcase workspaces to explore: askRuedi, which models Ruedi itself, and Acme Corp.

Connect an agent, for example Claude Code:

```shell
claude mcp add --transport http ruedi http://localhost:8844/mcp
```

Data lives in SQLite by default; MySQL and PostgreSQL are supported. See [configuration](docs/configuration.md).

## Features

### Model

- People, software systems, containers and components, with their relationships and groups
- Deployment: environments, nodes and what runs on them
- Technologies on every element and relationship, picked from the workspace's catalogue
- Model health: what your model, diagrams and technologies fall short of

![The Model module](docs/screenshot-model.png)

### Views

- System landscape, system context, container and component diagrams
- New diagrams start with what C4 says belongs on them, already arranged
- Diagrams tell you when the model has moved on; they never change by themselves
- Draw a line on the canvas and the relationship lands in the model

![A container view](docs/screenshot-views.png)

### Technologies

- One catalogue per workspace, with lifecycle, categories and logos, or your own upload
- An overview of what is used most and what is deprecated but still in use
- Technology radar, drawn by the [Zalando Tech Radar](https://github.com/zalando/tech-radar)
- Usage analysis: who has which technology, and merging duplicates into one

![The technology overview](docs/screenshot-technology-overview.png)

### Agents

Everything above is available over MCP at `/mcp` and REST at `/api`.
Ask your agent anything and it uses Ruedi to work from architectural facts instead of
assumptions. The same connection keeps the model up to date, or creates relationships from a
scan of a repository.

![Claude Code answering a question about Acme Corp's technologies over MCP](docs/screenshot-agents.png)

## Roadmap

- [x] Model
- [x] Views
- [x] Technology management, incl. intelligence and radar
- [ ] Login and permissions, incl. SSO / OAuth
- [ ] Architecture decision records
- [ ] Deployment Architecture
- [ ] Architecture and Technology audits

## Development

Java 25 is required.

```shell
./gradlew :backend:quarkusDev   # run with live reload
./gradlew :backend:test         # run the tests
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the rest. Contributions are welcome; please follow the
[Code of Conduct](CODE_OF_CONDUCT.md) and report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Third-party licences: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
