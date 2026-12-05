# ruedi

ruedi (askruedi.com) is an open-source, AI-native software and enterprise architecture tool.
Its first core feature is creating, managing and visualising C4 models. AI agents are
first-class users: everything a person can do in the UI should also be possible over MCP.

## Layout

- `ruedi-server/` is the application: a Quarkus backend written in **Kotlin** (not Java),
  built with Gradle. It serves a REST API under `/api`, an MCP server under `/mcp`
  (can be switched off in config) and a React app under `/`, with react-admin for all
  entities under `/admin`.
- `StructSmith/` is a git submodule kept for reference only. It is an MIT-licensed tool
  whose UI and UX come closest to what we want. Read it for ideas; do not change it.

## Ground rules

- The workspace is the topmost object. Every domain object belongs to exactly one workspace.
- ruedi is modular: roughly Model, Views, ADR and Technology. Only Model (Person,
  Software System) is in scope so far.
- Nothing we build may contradict the C4 model (c4model.com).
- The database is configurable: SQLite (default, one file), MySQL or PostgreSQL.
  Schema changes always go through Flyway migrations.
- Configuration comes from `RUEDI_*` environment variables or a `.yml` file.
- Logo and visual design are handled in a separate design session.
