# ruedi

ruedi (askruedi.com) is an open-source, AI-native software and enterprise architecture tool.
Its first core feature is creating, managing and visualising C4 models. AI agents are
first-class users: everything a person can do in the UI should also be possible over MCP.

## Layout

- `core/` is the shared kernel: configuration (`ruedi.*`), the database layer (ruedi's own
  connection pool, Flyway, Exposed), workspaces, the error and paging conventions, MCP plumbing.
- `model/` is the Model module: people and software systems, with their REST resources,
  MCP tools and migrations. Later modules (Views, ADR, Technology) sit beside it.
- `app/` is the Quarkus application. It assembles the modules, bundles the UI and builds
  the Docker image and the fat jar. It serves REST under `/api`, MCP under `/mcp` (can be
  switched off in config) and the React app under `/`, with an admin UI under `/admin`.
- `ui/` is the React app (Vite, TypeScript, Tailwind, shadcn).
- `docs/superpowers/specs/` holds the concept; read it before changing behaviour.
- `StructSmith/` is a git submodule kept for reference only. It is an MIT-licensed tool
  whose UI and UX come closest to what we want. Read it for ideas; do not change it.

The backend is **Kotlin** (not Java), built with Gradle on Java 25:
`JAVA_HOME=~/.sdkman/candidates/java/25.0.2-open ./gradlew :app:test`. Add `-Pdb=mysql` or
`-Pdb=postgres` after `scripts/test-databases.sh up` to run the same tests on those.

## Ground rules

- The workspace is the topmost object. Every domain object belongs to exactly one workspace.
- ruedi is modular: roughly Model, Views, ADR and Technology. Only Model (Person,
  Software System) is in scope so far.
- Nothing we build may contradict the C4 model (c4model.com).
- The database is configurable: SQLite (default, one file), MySQL or PostgreSQL.
  Schema changes always go through Flyway migrations.
- Configuration comes from `RUEDI_*` environment variables or a `.yml` file.
- REST and MCP are two front doors onto the same services. Rules live in the services.
- Module code never branches on the database kind. Each migration exists once per database.
- Logo and visual design are handled in a separate design session.
