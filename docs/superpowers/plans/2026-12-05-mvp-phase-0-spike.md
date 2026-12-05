# ruedi MVP Phase 0: Capability Spike Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove or disprove the eleven unverified claims in the MVP design with running code, and record exactly what the real build must use.

**Architecture:** One throwaway Gradle multi-project (`core`, `model`, `app`) is built first. Five independent copies of it then each prove one group of claims in parallel. Nothing from the spike's code is merged into the repository; its lasting output is the findings and, where a fallback was taken, a corrected design.

**Tech Stack:** Kotlin 2.4.20, Quarkus 4.0.1, Gradle 9.9.0, Java 25, Exposed 1.6.1, Flyway 13.12.2, HikariCP 7.1.0, sqlite-jdbc 3.54.1.0, Quarkus MCP server extension 2.1.0, Quinoa 4.0.1, React 19, Tailwind 4, shadcn, shadcn-admin-kit, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-05-mvp-design.md`. Read its sections "Design" and "Build order" before starting any task. The claim numbers below are the rows of its Phase 0 table.

## Global Constraints

**Where things live**

- **Throwaway.** All spike code lives under `SPIKE=/tmp/claude-1000/s/932055200479/scratchpad/spike`. Tasks 1 to 6 change nothing under `/home/boss/Projects/ruedi`.
- **Names.** Group and base package `com.askruedi`. Gradle projects `core`, `model`, `app`. `app` depends on `model`, `model` depends on `core`.
- **Gradle wrapper.** Copy `gradlew`, `gradlew.bat` and `gradle/wrapper/` from `/home/boss/Projects/ruedi/ruedi-server/`.

**Tools and versions**

- **Java 25.** Every Gradle and `java` command runs with `JAVA_HOME=$HOME/.sdkman/candidates/java/25.0.2-open` and that `bin` first on `PATH`.
- **Node 24.18.0.** Quinoa is told to install exactly this version. For `npm`/`npx` run by hand, put `$HOME/.nvm/versions/node/v24.18.0/bin` first on `PATH`.
- **Versions.** Quarkus platform BOM `io.quarkus.platform:quarkus-bom:4.0.1` and `io.quarkus.platform:quarkus-mcp-server-bom:4.0.1`. Kotlin Gradle plugin 2.4.20. Libraries the BOM manages take the BOM's version. Exposed 1.6.1 (never below 1.5.1). HikariCP 7.1.0. sqlite-jdbc 3.54.1.0.
- **Databases.** MySQL 8.4 and PostgreSQL 16, the oldest versions the spec promises.
- **Docs before memory.** Quarkus 4.0, Exposed 1.6 and the MCP extension 2.1 are newer than most training data. Read the official documentation (quarkus.io/guides, docs.quarkiverse.io, jetbrains.com/help/exposed) or the library's own source before guessing an API, and note the page used.
- **Generators.** Run scaffolding tools (`npm create vite`, `shadcn init` and the like) with their non-interactive flags; none may wait for input.

**Shared decisions, so parallel tasks agree**

- **Timestamps** are `kotlin.time.Instant` everywhere: stored through `exposed-kotlin-datetime`, written to JSON by kotlinx.serialization. A task that cannot make this work falls back to `java.time.Instant`, and reports it in a verdict row named "timestamp type".
- **Enums** have wire values that differ from their constant names: `Kind { PERSON, SOFTWARE_SYSTEM }` is written `person` and `software_system`; `Location { INTERNAL, EXTERNAL }` is written `internal` and `external`.
- **Lists.** `page` starts at 1. `size` defaults to 25 and may not exceed 200. `sort` looks like `name,asc`.
- **`PUT` bodies** have the shape of the record that `GET` returns. `id` and `kind` may be sent back and must then equal the stored values; `createdAt` and `updatedAt` may be sent back and are ignored; `version` is required; any other unknown field is rejected.

**Running safely beside other work**

Five tasks run copies of the same application at once, on a machine where the developer's IDE and unrelated containers are also running.

- **Ports.** Each task has an application port and a test port, set as `quarkus.http.test-port` in its copy's `application.properties` before its first build.

  | Task | Application | Tests | Other |
  | --- | --- | --- | --- |
  | 1 base | 18080 | 18180 | |
  | 2 database | 18081 | 18181 | MySQL 13306, PostgreSQL 15432, Docker run 18091 |
  | 3 configuration | 18082 | 18182 | 18092 for one case |
  | 4 MCP | 18083 | 18183 | |
  | 5 REST | 18084 | 18184 | |
  | 6 frontend | 18085 | 18185 | Vite 15173 |

  No application is ever started on 8080 or 8081. Port 8090 is taken.
- **Local only.** Every application started outside Docker passes `-Dquarkus.http.host=127.0.0.1`. Every Docker port is published on `127.0.0.1`.
- **Stopping an application.** Stop it only through the process that owns the task's own port:
  `kill $(ss -ltnpH "sport = :PORT" | grep -oP 'pid=\K[0-9]+' | sort -u)`.
  Never use `pkill`, `killall` or `./gradlew --stop`, and never kill a Gradle daemon: other tasks and the IDE share them.
- **Docker.** Every container, volume and image a task creates by hand has a name starting `ruedi-spike-`. Remove them by name only: `docker rm -fv NAME`, `docker volume rm NAME`, `docker rmi NAME`. Never run any `prune` command. Never remove a `postgres` or `mysql` image. Containers that Testcontainers starts are removed by Testcontainers.

**Evidence and fallbacks**

- **Evidence.** A claim is proven only by a command and its observed output, both recorded. Every runtime claim is checked against the packaged application, not only dev mode.
- **Fallbacks.** If a claim fails, take the fallback named in the spec's Phase 0 table, prove that instead, and say so in the verdict. Never report a fallback as the original claim.

**Findings file.** Each of Tasks 1 to 6 ends by writing `FINDINGS.md` in its own directory with exactly these sections:

```markdown
# Findings: <task name>
## Verdicts
| Claim | Verdict | Evidence |
(Verdict is PROVEN, PROVEN WITH FALLBACK or FAILED. Evidence is the command and its trimmed output.)
## What the real build must use
(Exact dependency coordinates, plugin ids, configuration lines and API calls with their imports.)
## Working files
(Full content of the build files, and the smallest code that proves each claim.)
## Surprises
## Not verified
```

As each task finishes, the coordinator copies its `FINDINGS.md` to `/home/boss/Projects/ruedi/docs/superpowers/specs/spike-findings/<task>.md`, because the spike directory does not survive a reboot.

## Review Focus

1. **A claim that holds in dev mode but fails once packaged.** Each task re-runs its checks against `app/build/quarkus-app/quarkus-run.jar`; Task 2 also against the fat jar and the Docker image.
2. **A database claim that holds on SQLite only.** Task 2 runs every database check on SQLite, MySQL and PostgreSQL, including the fat jar.
3. **A verdict nobody can reproduce.** Every verdict row carries its command and observed output; Task 7 rejects rows without them.
4. **A fallback taken quietly.** Verdicts name the fallback; Task 7 lists every one and updates the spec.
5. **Leftovers that break another task or the developer's machine.** Each task ends by confirming its ports are free and its named containers, volumes and images are gone.

---

### Task 0: Repository baseline

Done by the coordinator, not a subagent. The repository has no commits yet, so afterwards `mvp` is its only branch; that is intended.

**Files:**
- Create: `/home/boss/Projects/ruedi/.gitignore`

- [ ] **Step 1: Create the branch**

Run: `git -C /home/boss/Projects/ruedi switch -c mvp`
Expected: `Switched to a new branch 'mvp'`

- [ ] **Step 2: Write `.gitignore`**

```gitignore
.idea/
.gradle/
.kotlin/
build/
node_modules/
dist/
.quinoa/
data/
*.log
.env
```

- [ ] **Step 3: Commit what exists**

```bash
cd /home/boss/Projects/ruedi
git add .gitignore .gitmodules StructSmith CLAUDE.md docs ruedi-server
git commit -m "chore: baseline with scaffold, concept and StructSmith reference"
```

Expected: one commit on `mvp`; `git status --short` prints nothing.

---

### Task 1: Base skeleton (claim 1)

**Files (all under `$SPIKE/base`):**
- Create: `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties`
- Create: `core/build.gradle.kts`, `core/src/main/kotlin/com/askruedi/core/Greeter.kt`, `core/src/main/kotlin/com/askruedi/core/web/InfoResource.kt`, `core/src/main/kotlin/com/askruedi/core/mcp/CoreTools.kt`
- Create: `model/build.gradle.kts`, `model/src/main/kotlin/com/askruedi/model/rest/PingResource.kt`, `model/src/main/kotlin/com/askruedi/model/mcp/PingTools.kt`
- Create: `app/build.gradle.kts`, `app/src/main/resources/application.properties`

**Interfaces:**
- Produces in `core`: `Greeter`, an `@ApplicationScoped` bean with `fun greet(name: String): String` returning `"Hello, $name"`; `GET /api/info` returning `{"name":"ruedi"}`; MCP tool `core_ping` returning the text `core`.
- Produces in `model`: `GET /api/ping?name=Ada` returning `{"message":"Hello, Ada","module":"model"}` from `@Serializable data class Pong(val message: String, val module: String)`; MCP tool `ping` with one argument `name: String`, returning the text `Hello, Ada`. Both use `Greeter`.
- Produces: `/q/health` from `quarkus-smallrye-health`.
- Every resource and tool class is declared `internal`. `quarkus.rest.path=/api`. `quarkus.http.test-port=18180`.

- [ ] **Step 1: Create the Gradle multi-project**

`app` applies the Quarkus plugin and depends on `model`. `core` and `model` are Kotlin libraries in which Quarkus must discover beans, REST resources and MCP tools. Dependencies: `quarkus-kotlin`, `quarkus-rest`, `quarkus-rest-kotlin-serialization`, `quarkus-mcp-server-http`, `quarkus-smallrye-openapi`, `quarkus-smallrye-health`.

- [ ] **Step 2: Build**

Run: `cd $SPIKE/base && ./gradlew :app:build`
Expected: `BUILD SUCCESSFUL`

- [ ] **Step 3: Check the packaged application**

Run: `java -Dquarkus.http.host=127.0.0.1 -Dquarkus.http.port=18080 -jar app/build/quarkus-app/quarkus-run.jar &`, then request `/api/ping?name=Ada` and `/api/info`.
Expected: `{"message":"Hello, Ada","module":"model"}` and `{"name":"ruedi"}`

- [ ] **Step 4: Check MCP**

Over Streamable HTTP at `http://127.0.0.1:18080/mcp`, send `initialize`, then `tools/list`, then `tools/call` for `ping` with `{"name":"Ada"}` and for `core_ping`.
Expected: `tools/list` contains `ping` and `core_ping`; the calls return `Hello, Ada` and `core`. Record the exact curl commands, headers included.

- [ ] **Step 5: Check dev-mode reload across modules**

Stop the packaged application. Run `./gradlew :app:quarkusDev -Dquarkus.http.host=127.0.0.1 -Dquarkus.http.port=18080` in the background. Change `Greeter` in `core` to return `"Hi, $name"` and request `/api/ping?name=Ada` again without restarting.
Expected: `{"message":"Hi, Ada","module":"model"}`. Repeat with a change inside `PingResource` in `model`.

- [ ] **Step 6: Stop, revert and write `$SPIKE/base/FINDINGS.md`**

Stop dev mode by the port's owner. Revert both changes so copies start from `Hello`. Record how module discovery was achieved, whether `internal` classes are discovered, and the cold build time.
Run: `ss -ltnH "sport = :18080"`
Expected: no output.

---

Tasks 2 to 6 each start with `rsync -a --exclude build --exclude .gradle $SPIKE/base/ $SPIKE/<dir>/`, then set their own `quarkus.http.test-port`, and work only in that copy. They are independent and run in parallel.

### Task 2: Database, transactions, packaging (claims 2, 3, 8, 11)

**Directory:** `$SPIKE/db`. **Ports:** application 18081, tests 18181, Docker run 18091.

**Files:**
- Create in `core`: `db/Db.kt`, `workspace/WorkspaceTable.kt`, `workspace/WorkspaceResource.kt`, `workspace/WorkspaceTools.kt`, `spike/SpikeResource.kt`, `spike/SpikeTools.kt`
- Create in `model`: `persistence/ModelElementTable.kt`, `rest/PeopleResource.kt`
- Create: `core/src/main/resources/db/migration/{sqlite,mysql,postgres}/V202612051200__core_create_workspace.sql`
- Create: `model/src/main/resources/db/migration/{sqlite,mysql,postgres}/V202612051300__model_create_element.sql`
- Create in `app`: `src/main/docker/Dockerfile.jvm`, `src/test/kotlin/com/askruedi/DbMatrixTest.kt`

**Interfaces:**
- Consumes: the base skeleton from Task 1.
- Produces: `class Db` (`@ApplicationScoped`, started eagerly) with `fun <T> tx(block: () -> T): T`. At startup it reads `ruedi.db.kind` (`sqlite` default, `mysql`, `postgres`), `ruedi.db.path` (default `./data/ruedi.db`), `ruedi.db.url`, `ruedi.db.username`, `ruedi.db.password`; builds one HikariCP pool with the driver class named explicitly; runs Flyway with `locations=classpath:db/migration/<kind>` and history table `ruedi_schema_history`; calls `Database.connect(dataSource)`. It closes the pool on shutdown and on a dev-mode reload.
- Produces: tables exactly as the spec's "Data model" section gives them: `workspace` and `model_element`, with the unique index on `(workspace_id, kind, name_key)` and the cascade from workspace to element.
- Produces: `POST /api/workspaces` (`{"key","name"}`), `GET /api/workspaces` ordered by `name_key`, `POST` and `GET /api/workspaces/{key}/model/people`, MCP tool `workspace_list`.
- Produces: `GET /api/_spike/schema-diff` returning the strings from `MigrationUtils.statementsRequiredForDatabaseMigration` for both tables; `GET /api/_spike/thread` and MCP tool `spike_thread`, each returning the current thread's name from inside `tx`.

No Quarkus datasource, Agroal or Flyway extension is on the classpath.

- [ ] **Step 1: Start the databases**

```bash
docker run -d --name ruedi-spike-mysql -p 127.0.0.1:13306:3306 -e MYSQL_ROOT_PASSWORD=spike -e MYSQL_DATABASE=ruedi mysql:8.4
docker run -d --name ruedi-spike-pg -p 127.0.0.1:15432:5432 -e POSTGRES_PASSWORD=spike -e POSTGRES_DB=ruedi postgres:16
```

- [ ] **Step 2: Implement the files above and build**

Run: `./gradlew :app:build -x test`
Expected: `BUILD SUCCESSFUL`

- [ ] **Step 3: Claim 2, three databases**

For each of `sqlite`, `mysql`, `postgres`: start the packaged application on 18081 with only `RUEDI_DB_*` variables set, create a workspace and a person, read them back, restart, read them back again.
Expected: both reads return the data, and each record's `createdAt` is identical before and after the restart, to the microsecond. `ruedi_schema_history` holds both migrations.

- [ ] **Step 4: Claim 2, three packagings**

Build the fat jar with `./gradlew :app:build -x test -Dquarkus.package.jar.type=uber-jar`. Repeat Step 3 with the fat jar on all three databases, and in dev mode on SQLite. In the dev-mode run, change a source file to force one reload and request the API again.
Expected: everywhere, Flyway finds the script from `core` and the script from `model`. After the reload the API still answers and the log shows the old pool closing, with no "database is locked".

- [ ] **Step 5: Identical ordering and uniqueness**

On each database create workspaces whose `name_key` values are `b`, `a`, `z`, `ä`, `é`, `1`, `_` and list them. In one workspace create people named `a` and `ä`, then a second person named `a`.
Expected: the list order is byte-for-byte the same on all three databases. `a` and `ä` are both accepted on all three; the second `a` is refused on all three. Record the column collation each database needs for this.

- [ ] **Step 6: Claim 11, schema agreement**

Request `/api/_spike/schema-diff` on each migrated database. Then drop the `description` column of `model_element` (for SQLite through `python3`'s `sqlite3` module; the `sqlite3` command is not installed) and request it again.
Expected: `[]` first, a non-empty list second. Restore the column.

- [ ] **Step 7: Claim 3, transactions and SQLite under load**

Request `/api/_spike/thread`, call MCP tool `spike_thread`, then send 200 `POST /api/workspaces` requests to SQLite, 20 at a time.
Expected: both thread names are worker threads, not event-loop threads, and all 200 responses are successful. Record the SQLite settings and pool size used.

- [ ] **Step 8: Tests against each database**

`DbMatrixTest` is a `@QuarkusTest` that creates a workspace and lists it. A Gradle property selects the database; for MySQL and PostgreSQL the test starts its own container through Testcontainers.
Run: `./gradlew :app:test -Pdb=sqlite`, then `-Pdb=mysql`, then `-Pdb=postgres`
Expected: the test passes three times. Record the wiring, since every later database test copies it.

- [ ] **Step 9: Claim 8, zero configuration**

Start the fat jar in an empty directory with no `RUEDI_*` variables, passing only `-Dquarkus.http.host=127.0.0.1 -Dquarkus.http.port=18081`. Then build the image as `ruedi-spike-app` and run it as container `ruedi-spike-app` with `-p 127.0.0.1:18091:8080 -v ruedi-spike-data:/data`, the image defaulting `RUEDI_DB_PATH` to `/data/ruedi.db`. Create a workspace, remove the container, start a new one on the same volume.
Expected: outside Docker, `./data/ruedi.db` is created and the API works. In Docker, the workspace is still there in the new container.

- [ ] **Step 10: Clean up and write `$SPIKE/db/FINDINGS.md`**

Include the DDL that Exposed's `SchemaUtils.createStatements` prints for both tables on each database, the final migration scripts, and how timestamps and ids are stored on each.

```bash
docker rm -fv ruedi-spike-mysql ruedi-spike-pg ruedi-spike-app
docker volume rm ruedi-spike-data
docker rmi ruedi-spike-app
docker ps -a --format '{{.Names}}' | grep ruedi-spike
ss -ltnH "sport = :18081"
```

Expected: the last two commands print nothing.

---

### Task 3: Configuration (claim 5)

**Directory:** `$SPIKE/config`. **Ports:** application 18082, tests 18182, case 8 uses 18092.

**Files:**
- Create in `core`: `config/RuediConfig.kt`, plus whatever loads the yml file
- Create in `core`: `spike/ConfigResource.kt`
- Create in `app`: `src/test/kotlin/com/askruedi/ConfigProfileTest.kt`
- Modify: `app/src/main/resources/application.properties`

**Interfaces:**
- Produces: `@ConfigMapping(prefix = "ruedi") interface RuediConfig` in `core` with `db().kind()` (default `sqlite`), `db().path()` (default `./data/ruedi.db`), `mcp().enabled()` (default `true`), `http().port()` (default `8080`), `http().host()` (default `0.0.0.0`).
- Produces: exactly one yml file is read, the first of: the path in `RUEDI_CONFIG`, `./ruedi.yml`, `./config/ruedi.yml`. If `RUEDI_CONFIG` names a file that does not exist, startup fails with a message naming the path.
- Produces: `GET /api/_spike/config` returning the effective `ruedi.*` values as JSON.
- `ruedi.http.port` and `ruedi.http.host` drive Quarkus's own listen settings.

- [ ] **Step 1: Implement and build**

Run: `./gradlew :app:build -x test`
Expected: `BUILD SUCCESSFUL`

- [ ] **Step 2: Run the precedence matrix against the packaged application**

Each case starts the application from a fresh scratch working directory. Cases that do not set the port themselves pass `-Dquarkus.http.port=18082`; every case passes `-Dquarkus.http.host=127.0.0.1`.

| # | Setup | Expected |
| --- | --- | --- |
| 1 | no yml, no variables | reports kind `sqlite` and `ruedi.http.port` 8080 |
| 2 | `ruedi.yml` with kind `postgres` and port 18082, no port on the command line | reports kind `postgres`; listens on 18082 |
| 3 | case 2 plus `RUEDI_DB_KIND=mysql` | reports kind `mysql` |
| 4 | only `config/ruedi.yml` | its values are used |
| 5 | `RUEDI_CONFIG=/abs/path/other.yml`, and a different `./ruedi.yml` also present | the values of `other.yml` are used |
| 6 | `RUEDI_CONFIG` names a missing file | startup fails and the message contains that path |
| 7 | yml contains `ruedi.db.knd` | startup fails and the message contains `ruedi.db.knd` |
| 8 | `RUEDI_HTTP_PORT=18092`, no port on the command line | listens on 18092 |
| 9 | `RUEDI_UNRELATED=1` and `RUEDI_HOME=/x` set | startup succeeds |

- [ ] **Step 3: Check configuration can be overridden in a test**

`ConfigProfileTest` is a `@QuarkusTest` with a test profile that sets `ruedi.db.kind=mysql` and asserts `/api/_spike/config` reports `mysql`.
Run: `./gradlew :app:test`
Expected: the test passes.

- [ ] **Step 4: Write `$SPIKE/config/FINDINGS.md`**

Record the loading mechanism and the ordinal each source gets.
Run: `ss -ltnH "sport = :18082"; ss -ltnH "sport = :18092"`
Expected: no output.

---

### Task 4: MCP (claims 4, 10, and the MCP half of 7)

**Directory:** `$SPIKE/mcp`. **Ports:** application 18083, tests 18183.

**Files:**
- Create in `core`: `mcp/McpSwitch.kt`
- Create in `model`: `mcp/ElementTools.kt`, `domain/Kind.kt`, `domain/Location.kt`
- Create in `app`: `src/test/kotlin/com/askruedi/McpToolsTest.kt`

**Interfaces:**
- Produces: `ruedi.mcp.enabled` (default `true`, variable `RUEDI_MCP_ENABLED`), read at runtime. When false, every request to `/mcp` and below is answered 404.
- Produces: tools backed by an in-memory map: `element_create(workspace, kind, name, description?, location?)`, `element_update(id, version, name?, description?, location?)`, `element_delete(id)`. `kind` and `location` use the enums from Global Constraints. `element_delete` is marked destructive.
- Produces: a successful result is compact JSON written with kotlinx.serialization; an error is a failed result carrying a stable `code` and a message.

- [ ] **Step 1: Implement and build**

Run: `./gradlew :app:build -x test`
Expected: `BUILD SUCCESSFUL`

- [ ] **Step 2: Claim 4, extension and switch**

With the packaged application on 18083: call `tools/list` and one tool. Restart with `RUEDI_MCP_ENABLED=false` and repeat, also requesting `/api/ping`.
Expected: tools work when enabled. When disabled, `POST /mcp` and `GET /mcp/sse` return 404 while `/api/ping` returns 200. No rebuild between the two runs.

- [ ] **Step 3: Claim 7, results and enums over MCP**

Call `element_create` with kind `software_system` and location `external`.
Expected: the result text is one line of JSON containing `"kind":"software_system"` and `"location":"external"`, with no indentation. In `tools/list`, the input schema for `kind` allows exactly `person` and `software_system`, and for `location` exactly `internal` and `external`. Write this as a claim 7 verdict row.

- [ ] **Step 4: Claim 10, unknown arguments**

Call `element_update` with `{"id":"…","version":1,"desciption":"x"}`.
Expected: a failed tool result whose content carries `validation_failed` and names `desciption`. Record whether the extension did this itself or ruedi's check did.

- [ ] **Step 5: Argument and result details**

Establish and record: whether an omitted optional argument can be told apart from an empty string; how a tool returns an error with `code`, message and details; whether structured content is available; how the destructive marker and the server instructions are set; the size in bytes of the `tools/list` response.

- [ ] **Step 6: Check the MCP test client**

`McpToolsTest` is a `@QuarkusTest` using `quarkus-mcp-server-test` that lists the tools and calls `element_create`.
Run: `./gradlew :app:test`
Expected: the test passes.

- [ ] **Step 7: Write `$SPIKE/mcp/FINDINGS.md`**

Run: `ss -ltnH "sport = :18083"`
Expected: no output.

---

### Task 5: REST and JSON (claim 7)

**Directory:** `$SPIKE/rest`. **Ports:** application 18084, tests 18184.

**Files:**
- Create in `core`: `web/RuediException.kt`, `web/ProblemMapper.kt`, `web/Page.kt`
- Create in `model`: `domain/Location.kt`, `rest/PersonDto.kt`, `rest/PeopleResource.kt`
- Create in `app`: `src/test/kotlin/com/askruedi/PeopleResourceTest.kt`
- Modify: `app/src/main/resources/application.properties`

**Interfaces:**
- Produces: `@Serializable data class Page<T>(val items: List<T>, val total: Long, val page: Int, val size: Int)`.
- Produces: an in-memory `/api/workspaces/{workspace}/model/people` with list (`page`, `size`, `sort`, `q`, `ids`, `location`), `POST`, `GET {id}`, `PUT {id}`, `DELETE {id}`, following the list and `PUT` rules in Global Constraints. A person has `id`, `name`, `description` (nullable), `location` (the enum), `createdAt`, `updatedAt`, `version`.
- Produces: errors as `application/problem+json` with `type`, `title`, `status`, `detail`, `code` and `errors` (`[{field, message}]`). Codes: `validation_failed`, `not_found`, `name_taken`, `stale_version`.
- Produces: `GET /api/openapi`.

- [ ] **Step 1: Implement and build**

Run: `./gradlew :app:build -x test`
Expected: `BUILD SUCCESSFUL`

- [ ] **Step 2: Check requests against the packaged application**

| Request | Expected |
| --- | --- |
| `POST` with location `external` | 201; the body has `"location":"external"` and timestamps as ISO-8601 strings |
| `POST` with an unknown field `nmae` | 400, `code` `validation_failed`, the field named |
| `POST` with malformed JSON | 400, problem body |
| `POST` without `name` | 400, an entry for `name` in `errors` |
| `POST` with location `EXTERNAL` | 400, `code` `validation_failed` |
| `GET` an unknown id | 404, `code` `not_found` |
| `PUT` the unchanged body that `GET` returned | 200, `version` increased by one |
| `PUT` with a different `id` in the body | 400, `code` `validation_failed` |
| `PUT` with a stale `version` | 409, `code` `stale_version`, the current record in the body |
| `PUT` without `version` | 400, `code` `validation_failed` |
| list with `page=0` or `size=201` | 400, `code` `validation_failed` |

- [ ] **Step 3: Check the OpenAPI document**

Request `/api/openapi`.
Expected: it describes the people resource, the `Page` envelope and the person schema. Required and nullable fields match the Kotlin types, `location` is an enum of exactly `internal` and `external`, and the timestamps are strings in date-time format. Also establish how to write the document to a file during the build, and record it.

- [ ] **Step 4: Check a REST test**

`PeopleResourceTest` is a `@QuarkusTest` using REST Assured that creates a person and lists it.
Run: `./gradlew :app:test`
Expected: the test passes. Record whether such a test can also live in `model`, and recommend where tests should go.

- [ ] **Step 5: Write `$SPIKE/rest/FINDINGS.md`**

Record how absent, null and defaulted fields behave and the serialization settings.
Run: `ss -ltnH "sport = :18084"`
Expected: no output.

---

### Task 6: Frontend (claims 6, 9)

**Directory:** `$SPIKE/ui`. **Ports:** application 18085, tests 18185, Vite 15173.

**Files:**
- Create: `$SPIKE/ui/ui/` (a Vite project beside `app`): `package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/routes/Home.tsx`, `src/routes/Workspace.tsx`, `src/admin/Admin.tsx`, `src/admin/dataProvider.ts`, `e2e/admin.spec.ts`
- Create in `model`: `rest/PeopleResource.kt`
- Modify: `app/build.gradle.kts`, `app/src/main/resources/application.properties`

**Interfaces:**
- Produces in `model`: an in-memory people resource with the same paths, list rules, `PUT` rules and problem bodies as Task 5's Interfaces. It must enforce `version` and reject unknown fields, because the admin is being proven against those rules.
- Produces: routes `/` (a shadcn button and data from `/api/ping` through TanStack Query), `/w/:workspace` (three resizable panes, static content), `/admin/*` (loaded on demand; resource `people` with list, search, sorting, paging, a location filter, create, edit and delete, built with shadcn-admin-kit).
- Produces: `dataProvider.ts`, written for the list shape `{items, total, page, size}`. It shows a problem body's `errors` at the matching form fields and reports `stale_version` as a conflict.
- Produces: Quinoa serving `../ui` at `/` with client-side routing, `/api`, `/mcp` and `/q` excluded, and Node 24.18.0 installed by Quinoa.

- [ ] **Step 1: Create the frontend and wire Quinoa**

React 19, TypeScript, Tailwind 4, shadcn generated with its own tool, shadcn-admin-kit.

- [ ] **Step 2: Build through Gradle**

Run: `./gradlew :app:build -x test`
Expected: `BUILD SUCCESSFUL`, with Quinoa installing Node and building the frontend.

- [ ] **Step 3: Claim 6, routing in the packaged application**

| Request to 18085 | Expected |
| --- | --- |
| `GET /` | 200, HTML |
| `GET /w/acme` | 200, the same HTML |
| `GET /admin/people` | 200, the same HTML |
| `GET /api/ping?name=Ada` | 200, JSON |
| `GET /api/nope` | 404, not HTML |
| MCP `initialize` on `/mcp` | succeeds |
| `GET /q/health` | 200, JSON |

Also start dev mode with Vite on 15173 and confirm the page is served through the Vite dev server and the API still answers.

- [ ] **Step 4: Claim 9, the admin kit in a real browser**

`e2e/admin.spec.ts` is a Playwright test using the installed Chrome (`channel: 'chrome'`). Against the packaged application it opens `/admin/people`, creates a person, finds it in the list, edits it, searches, sorts, changes page, filters by location and deletes it. It also submits an empty name and expects the error at the name field.
Run: `npx playwright test`
Expected: the test passes.

- [ ] **Step 5: Look at it**

Take screenshots of `/`, `/w/acme` and `/admin/people` and open them.
Expected: Tailwind and the admin kit render without broken styling. Confirm `dist/assets` holds a separate chunk for the admin.

- [ ] **Step 6: Types from the API**

Run `openapi-typescript` against the application's OpenAPI document.
Expected: a TypeScript file describing the people resource. Then establish whether the document can exist before Quinoa builds the frontend inside the same Gradle build, and recommend one of: generate the types in an earlier build step, or commit them and fail the build when they are stale.

- [ ] **Step 7: Write `$SPIKE/ui/FINDINGS.md`**

Record how shadcn-admin-kit is installed, which router and query versions it needs, and how the data provider maps field errors and `stale_version`.
Run: `ss -ltnH "sport = :18085"; ss -ltnH "sport = :15173"`
Expected: no output.

---

### Task 7: Findings note and corrected design

**Files:**
- Create: `/home/boss/Projects/ruedi/docs/superpowers/specs/2026-12-05-mvp-spike-findings.md`
- Modify: `/home/boss/Projects/ruedi/docs/superpowers/specs/2026-12-05-mvp-design.md` (only where a fallback was taken or a finding contradicts it)

**Interfaces:**
- Consumes: the six files under `docs/superpowers/specs/spike-findings/`.
- Produces: the note the backend and frontend plans are written from.

- [ ] **Step 1: Check the evidence**

Every verdict row in the six files has a command and observed output. Send back any that do not. If Tasks 2 and 5 report different timestamp types, run one check of the surviving type in the other task's copy.

- [ ] **Step 2: Write the findings note**

Sections: a verdict table for claims 1 to 11; every fallback taken; "What the real build must use", merged across tasks; pointers to the working files in `spike-findings/`; surprises; what stayed unverified. The result for shadcn-admin-kit is written as a recommendation for the product owner, who decides.

- [ ] **Step 3: Correct the design**

For each fallback or contradicting finding, change the affected section of the spec and add one line to its "Calls made for you to check".

- [ ] **Step 4: Commit**

```bash
cd /home/boss/Projects/ruedi
git add docs/superpowers
git commit -m "docs: record spike findings and correct the design"
```
