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
  conventions, MCP plumbing), `com.askruedi.model` is the Model module and
  `com.askruedi.views` is the Views module beside it. `com.askruedi.showcase` makes the
  Acme Corp workspace that a new install starts with; it may use `core`, `model` and
  `views`, and nothing depends on it. Later modules (ADR, Technology) become packages
  beside them.
- `frontend/` is the React app (Vite, TypeScript, Tailwind, shadcn). It is a Gradle
  subproject with no build logic of its own. `frontend/src/modules/views/` is the part of
  the app that belongs to Views.
- `docs/superpowers/specs/` holds the concept; read it before changing behaviour.
- `StructSmith/` is a git submodule kept for reference only. It is an MIT-licensed tool
  whose UI and UX come closest to what we want. Read it for ideas; do not change it.

Build and test on Java 25:
`JAVA_HOME=~/.sdkman/candidates/java/25.0.2-open ./gradlew :backend:test`. Add `-Pdb=mysql`
or `-Pdb=postgres` after `backend/scripts/test-databases.sh up` to run the same tests there.

## Ground rules

- The workspace is the topmost object. Every domain object belongs to exactly one workspace.
- Ruedi is modular: roughly Model, Views, ADR and Technology. Model and Views are in scope
  so far. Model holds everything C4 describes outside of diagrams: people, software
  systems, containers and components; relationships; named groups; and deployment
  (environments, deployment nodes, infrastructure nodes, instances of software systems and
  containers). Views holds the saved C4 diagrams: system landscape, system context,
  container and component. Deployment views are not built yet. Where c4model.com is
  silent, Ruedi follows Structurizr.
- Model never depends on Views, in the backend or in the frontend. Views may use Model.
- A view stores which elements are on it, where they are and which side of a card a line
  attaches to. It never stores which relationships exist: that is Model's to say.
- Views changes the model only through Model's services.
- The showcase is created through the services, never by SQL, and only on a new database:
  one that had no schema history before this start.
- The Eclipse Layout Kernel arranges the cards on the server. `Arranger.kt` is the only
  file that touches it.
- An element's colour follows from its C4 type and whether it is external, in
  C4-PlantUML's palette. The blue is replaced by the workspace's base colour (one of ten,
  C4 blue unless chosen) or a group's for what is in it; external stays grey. `c4Colour.ts` decides both; see `design/DESIGN.md`.
- Nothing we build may contradict the C4 model (c4model.com).
- The database is configurable: SQLite (default, one file), MySQL or PostgreSQL.
  Schema changes always go through Flyway migrations.
- Configuration comes from `RUEDI_*` environment variables or a `.yml` file.
- REST and MCP are two front doors onto the same services. Rules live in the services.
- The health check (`HealthService`, `GET /model/health`, `model_health`) only reads and only
  advises: warnings and suggestions. It has no errors, because the services refuse what breaks
  an invariant. A module adds its rules by implementing `HealthChecks`, as Views does.
- Module code never branches on the database kind. Each migration exists once per database.
- Logo and visual design are handled in a separate design session.
- The brand is written "askRuedi", or just "Ruedi", always with an uppercase R. Lowercase
  `ruedi` is only for technical names: the package `com.askruedi`, `RUEDI_*` variables,
  `ruedi.*` keys, `ruedi.yml`, the Docker image and the MCP server name.
