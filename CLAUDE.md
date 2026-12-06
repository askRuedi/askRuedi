# askRuedi

askRuedi (askruedi.com) is an open-source, AI-native software and enterprise architecture tool.
Its first core feature is creating, managing and visualising C4 models. AI agents are
first-class users: everything a person can do in the UI should also be possible over MCP.

## Layout

- `backend/` is the server: one Gradle project, written in **Kotlin** (not Java) on Quarkus.
  It serves REST under `/api`, MCP under `/mcp` (can be switched off in config) and the
  frontend under `/`, with an admin UI under `/admin`. Quinoa, in the backend, builds the
  frontend. Inside it, package `com.askruedi.core` is the shared kernel (configuration,
  Ruedi's own connection pool with Flyway and Exposed, workspaces, error and paging
  conventions, MCP plumbing) and `com.askruedi.model` is the Model module. Later modules
  (Views, ADR, Technology) become packages beside `model`.
- `frontend/` is the React app (Vite, TypeScript, Tailwind, shadcn). It is a Gradle
  subproject with no build logic of its own.
- `docs/superpowers/specs/` holds the concept; read it before changing behaviour.
- `StructSmith/` is a git submodule kept for reference only. It is an MIT-licensed tool
  whose UI and UX come closest to what we want. Read it for ideas; do not change it.

Build and test on Java 25:
`JAVA_HOME=~/.sdkman/candidates/java/25.0.2-open ./gradlew :backend:test`. Add `-Pdb=mysql`
or `-Pdb=postgres` after `backend/scripts/test-databases.sh up` to run the same tests there.

## Ground rules

- The workspace is the topmost object. Every domain object belongs to exactly one workspace.
- Ruedi is modular: roughly Model, Views, ADR and Technology. Only Model is in scope so
  far. It holds everything C4 describes outside of diagrams: people, software systems,
  containers and components; relationships; named groups; and deployment (environments,
  deployment nodes, infrastructure nodes, instances of software systems and containers).
  Where c4model.com is silent, Ruedi follows Structurizr.
- Nothing we build may contradict the C4 model (c4model.com).
- The database is configurable: SQLite (default, one file), MySQL or PostgreSQL.
  Schema changes always go through Flyway migrations.
- Configuration comes from `RUEDI_*` environment variables or a `.yml` file.
- REST and MCP are two front doors onto the same services. Rules live in the services.
- Module code never branches on the database kind. Each migration exists once per database.
- Logo and visual design are handled in a separate design session.
- The brand is written "askRuedi", or just "Ruedi", always with an uppercase R. Lowercase
  `ruedi` is only for technical names: the package `com.askruedi`, `RUEDI_*` variables,
  `ruedi.*` keys, `ruedi.yml`, the Docker image and the MCP server name.
