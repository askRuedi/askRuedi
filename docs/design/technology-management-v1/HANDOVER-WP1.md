# Handover — WP1 Technology foundation

Refs #17 (https://github.com/askRuedi/askRuedi/issues/17). The issue stays open: this is the
first of three work packages.

Worked on branch `worktree-bridge-cse_01CcFVDNSRYbAZkJimUjKN3b`, fast-forwarded to `master`
at `6d12f35` (Model health and the port change were merged after the worktree was made).
**Nothing is committed or pushed, and there is no pull request**: none was authorized. The
specification folder is staged as `docs/design/technology-management-v1/`, copied from the
main checkout. It is the third and final version of the design; the implementation was
first built against an earlier one and then checked against this one and brought in line
(section 2a). Screenshots of the result are in `screenshots-wp1/` beside this file.

## 1. What is implemented

**Catalogue (backend).** A technology is an entry of its workspace's catalogue: id, name,
description, category, lifecycle, radar recommendation, icon, website, aliases, tags, notes,
radar rationale, review date. Lifecycle defaults to `unknown`, radar to `unclassified`; the
two are independent and nothing is inferred. CRUD, list with search over names and aliases,
filters (category, lifecycle, radar, in use) and sorting, over REST and MCP.

**Ordered assignments.** Every element of every kind and every relationship has
`technologies`: an ordered list of technology ids, each once. Duplicates, unknown ids and ids
of another workspace are refused by the services. Reordering is sending the list in its new
order; the owner's `version` guards it like every other field.

**Migration.** Every technology text that existed is split at its commas and nowhere else,
trimmed, emptied of blanks, matched without regard to case within its workspace, and turned
into catalogue entries and ordered references. The texts are kept. See section 5.

**Picker.** One component replaces every editable technology text: the element form and the
relationship form (which Views shows too, so a card or a line picked on a diagram is edited
with it), for creating and editing, and the admin's container, component and relationship
forms. Search by name or alias; chosen entries are not offered again; rows are numbered,
linked to the catalogue, moved with arrow buttons (keyboard) or by dragging, and removed.
"Create “X”" appears only when no name or alias is exactly X; it creates at once and says
so. A name created elsewhere in the meantime is taken instead of failing. Deprecated and
retired entries carry a badge and can still be assigned.

**Catalogue (app).** A third module, **Technologies**, in the rail. Left pane: the heading,
"Workspaces" and one entry, Catalogue (no links to pages that do not exist yet). Middle:
three figures (Technologies, In use, Unused), search, four filters, a sortable table (name
with icon and description, category, lifecycle and radar as chips, Uses as a total with
"3 E / 0 R" below). Right, only while a technology is selected or being created: its icon,
name and category; Name, Lifecycle, Radar recommendation, Description, Website; the other
metadata folded under "Metadata"; Usage with Elements, Relationships and Systems and "View
assignments", which lists every element and relationship that has it, each a link to where
it is edited. `?technology=<id>` selects, `?new=technology` starts one with the name
focused. A technology in use has a disabled Delete with the reason below it; an unused one
is deleted after a question. The top bar's search finds technologies by name and alias.

**Consumers.** Element and relationship tables show the first three as chips with their
icons and "+N" with the full list as title, and filter by one technology of the list.
Diagram cards show the first three, lines the first two (in brackets after the
description), both with "+N" and the full list as title; the relationship form shows the
resulting diagram label; no line of technology without any. Model outline, element and relationship
JSON, search hints and the tree read names from the catalogue. A rename shows everywhere
after the next read.

## 2. Decisions

- **A Technology module that Model depends on.** `com.askruedi.technology` knows nothing of
  elements. Model owns the two assignment tables and tells the catalogue who has what through
  `TechnologyUsers` (the pattern of `ElementDependents`). Frontend the same way round:
  `modules/technology` imports no other module; Model adds the "Assigned to" section through
  the shell's `detailSections` with subject `technology`.
- **One canonical store.** `model_element_technology` and `model_relationship_technology`
  (owner id, technology id, ordinal; primary key owner + technology). The old `technology`
  columns are renamed to `technology_before_catalogue` and no longer mapped by the code.
- **`technology` stays in the API as a derived, read-only text** ("Kotlin, Quarkus"), read
  from the catalogue on every read. This keeps existing clients, agents and 200 existing
  tests working, and lets pure frontend code get names without a second query. To make it
  exact, **a technology's name cannot contain a comma**.
- **Writing `technology` still works, as an adapter**: the text goes through the same
  function as the migration (`technologyNames`), each name is matched by name, then by a
  unique alias, else created. An alias shared by several technologies is refused with their
  names. Given both `technology` and `technologies`, they must agree, or one must be what
  was read (then the other is the change); anything else is `400` on `technology`. A `PUT`
  with neither clears, like every other field.
- **Every kind may have technologies.** The rule "technology does not apply to a person" is
  gone, as the specification asks. `missing_technology` still asks only containers and
  components.
- **A code migration.** Names are compared in the form `nameKey` gives (NFKC, lower case),
  which no database computes, so the data step is a Flyway Java migration written in Kotlin,
  one class for all three databases, handed to `Db` as a bean. The schema step is SQL per
  database as before. `CLAUDE.md` records this.
- **Icons are names, not markup.** A closed list of 26 names (`ICONS` in `Technology.kt`),
  drawn from the app's own icon set; without one, the first letter of the name. The mockups
  show brand logos; no logo set is vetted for this, so none is used.
- **Websites** must parse as `http` or `https` with a host; anything else is refused by the
  service.
- **The rail is 16 pixels wider** (`w-20`): "Technologies" does not fit 56 pixels.
- **Three generic components moved** from `modules/model` to `app` (`Select`,
  `SortableHead`, `DetailsForm`) so that Technology need not import Model. One-line
  re-exports remain at the old paths.

## 2a. Checked against the final design

The five WP1 screens and the "Final UX contract" of `SHARED.md` were compared with the
running app on a workspace built through the API from `example-data.json` (scratch database
only; nothing of it is in the product). The figures agree with the design's: 18
technologies, 16 in use, 13 element and 14 relationship assignments; Kotlin 3 E / 0 R, gRPC
0 E / 2 R, Kafka 1 E / 2 R, Kotlin in 1 system.

Brought in line after the comparison: the sidebar's heading; icon tiles for the three
figures; filter labels; coloured lifecycle and radar chips (the word is always in the
chip); one Uses column; the inspector's order, folded Metadata, usage figures, assignments
drilldown and disabled Delete; no inspector without a selection (a module may now say so
with `hasDetails`, and the shell leaves the pane out); the picker's icons, its list of
choices as a dropdown that opens on focus, and its wording; chips in tables; technologies
inline on diagram lines; the diagram label in the relationship form.

Systems counts each software system once that is, or holds, an element with the
technology, or an end of a relationship with it. External systems count; people do not;
deployment elements belong to no system.

## 3. Contracts

REST, all under `/api/workspaces/{workspace}`:

| Call | Notes |
|---|---|
| `GET /technologies` | `page`, `size`, `sort` (name, category, lifecycle, radar, elements, relationships, createdAt, updatedAt), `q` (names and aliases), `ids`, `category`, `lifecycle`, `radar`, `inUse` |
| `POST /technologies` | `name` required; `201` |
| `GET /technologies/{id}` | with `elements` and `relationships`, counted now |
| `PUT /technologies/{id}` | the shape `GET` returns; `version` required; what is left out is cleared or set to its default |
| `DELETE /technologies/{id}` | `204`; `409 technology_in_use` while anything has it |
| elements and relationships | `technologies: string[]` on read, create and update; `technology` derived on read, adapter on write |

Errors: `validation_failed`, `name_taken` (409), `stale_version` (409, with `current`),
`not_found`, and the new `technology_in_use` (409).

Changed: `sort=technology` on element lists is no longer accepted (the column is gone).

MCP (38 tools, 5 new): `technology_list`, `technology_get`, `technology_create`,
`technology_update`, `technology_delete`. `element_create`, `element_update`,
`relationship_create` and `relationship_update` take `technologies` (ids) beside
`technology` (names). `modeling_guide` has a "Technologies" section; `model_outline` shows
names in brackets, and "NO TECHNOLOGY" only on containers and components.

Reusable for WP2 and WP3: `TechnologyService` (`all`, `list`, `get`, `resolve`, `names`),
`TechnologyUsers`, `technologyNames`; frontend `useTechnologies`,
`useTechnologyMutations`, `TechnologyPicker`, `TechnologyIcon`, `TechnologyNames`,
`StateChip`, `Figure`, `catalogue.ts` (`technologyHref`, `namesOf`, `shortList`, `matching`,
`called`, the label lists), Model's `ownersOf` and `systemsOf`, the shell's `hasDetails`, `TECHNOLOGY_SUBJECT` for sections other modules add, and the left pane's `<nav>` in
`technology/panes.tsx`, where Overview, Radar and Usage analysis get their entries.

Authorization: the app has no users or permissions. The boundary is the workspace: every
call is scoped by workspace key, and assignments are checked against the owner's workspace.

## 4. Model Health: reachability review

Applied to the six existing rules. All six are reachable through supported writes, so none
was removed and none added (new technology findings belong to WP3).

| Rule | Reachable because | Severity |
|---|---|---|
| `missing_element_description` | description is optional on every create, REST, MCP and app | warning |
| `missing_relationship_description` | same | warning |
| `missing_technology` | the list may be empty; the migration leaves owners without text empty. Now checks an empty list, on containers and components only | warning |
| `element_missing_from_view` | an element added after a view was made | warning |
| `unconnected_element` | an element without relationships | suggestion |
| `missing_component_view` | a container with components and no component view | suggestion |

Not checks, because they cannot be stored: a reference to a technology that does not exist
(foreign key), the same technology twice on one owner (primary key), two technologies of one
name (unique constraint), a technology of another workspace on an owner (the service checks
under the workspace lock; no other write path exists), an invalid lifecycle, radar, category
or icon (the service parses them). Tests for these are at the write boundary
(`TechnologyApiTest`), not in health.

## 5. Migration, deployment, rollback

Migrations: `V202612091000__technology_create.sql` (per database) creates the three tables
and renames the two text columns; `V202612091100__model_technologies_from_text` (Kotlin)
moves the data. Flyway runs each once, the data step in one transaction.

Rule, as specified, with no exceptions: split at every literal comma; trim; drop empty
parts; within one owner keep the first of names that differ only in case; within one
workspace one entry per name, spelt as first written (owners in order of creation). Nothing
else separates: `JSON/HTTPS`, `C# and F#`, `PostgreSQL 16` stay whole. Names that differ in
more than case (`Postgres`, `PostgreSQL`) stay two entries.

Report: the migration logs one line, for example on the showcase of the previous build:

```
Technology catalogue: 37 technology texts became 42 references to 23 new technologies in 1 workspaces.
```

and warns about any text split at a comma inside brackets (`Kafka (Avro, JSON)`), naming the
owner. The full mapping can be read at any time:

```sql
SELECT e.id, e.technology_before_catalogue, t.name, l.ordinal
FROM model_element e
LEFT JOIN model_element_technology l ON l.element_id = e.id
LEFT JOIN technology_technology t ON t.id = l.technology_id
WHERE e.technology_before_catalogue IS NOT NULL
ORDER BY e.id, l.ordinal;
```

(and the same with `model_relationship` / `relationship_id`).

Idempotent: an owner that already has references is skipped and existing names are reused,
so a forced second run adds nothing (tested).

Deploy: back up the database, start the new version. No configuration changes.

Rollback: restore the backup. Without one: stop the app, drop
`model_element_technology`, `model_relationship_technology` and `technology_technology`,
rename `technology_before_catalogue` back to `technology` on both tables, delete the two
rows of these versions from `ruedi_schema_history`, start the previous version. The texts
are then as they were at the upgrade; assignments changed since are lost. A later migration
can drop the two kept columns once a rollback is no longer wanted.

## 6. Files

New, backend: `technology/domain/Technology.kt`, `TechnologyService.kt`;
`technology/persistence/TechnologyTable.kt`; `technology/rest/TechnologyResource.kt`;
`technology/mcp/TechnologyTools.kt` (tools and guide section);
`model/domain/TechnologyAssignments.kt`; `model/persistence/ModelTechnologyTables.kt`,
`V202612091100__model_technologies_from_text.kt`; the SQL migration for sqlite, postgres and
mysql; `TechnologyApiTest.kt`, `TechnologyMigrationTest.kt`.

Changed, backend: `core/db/Db.kt` (Java migrations), `core/web/Problems.kt` (one code);
`model/domain/Element.kt`, `Relationship.kt`, `ElementRules.kt`, `ElementService.kt`,
`RelationshipService.kt`, `ModelHealth.kt`; both model table objects; `ElementResources.kt`,
`RelationshipResource.kt`; `ModelTools.kt`, `RelationshipTools.kt`, `ModelOutline.kt`,
`ModelGuide.kt`; tests `HealthRulesTest`, `HierarchyApiTest`, `ModelApiTest`,
`McpModelTest`, `McpTest`.

New, frontend: `modules/technology/` (`index.ts`, `catalogue.ts`, `queries.ts`,
`panes.tsx`, `TechnologyForm.tsx`, `TechnologyPicker.tsx`, `TechnologyIcon.tsx`,
`TechnologyChip.tsx`, `TechnologyNames.tsx`, `catalogue.test.ts`);
`modules/model/TechnologyUsage.tsx` and its test;
`e2e/technology.ts`, `e2e/technology.spec.ts`.

Changed, frontend: `api/schema.d.ts` (regenerated), `types.ts`, `client.ts`;
`shell/modules.ts`, `shell/Rail.tsx`, `shell/module.ts` and `shell/WorkspaceShell.tsx`
(`hasDetails`); `app/Select.tsx`, `SortableHead.tsx`,
`DetailsForm.tsx` (moved; `DetailsForm` gained `deleteBlocked`); model `ElementForm`, `RelationshipForm`, `ElementTable`,
`RelationshipTable`, `OverviewTab`, `scope.ts`, `kinds.ts`, `queries.ts`, `index.ts`,
`testModel.ts`; views `ElementCard`, `RelationshipLine`, `graph.ts`; admin
`modelResources.tsx`, `dataProvider.ts`; the tests beside them; four existing e2e specs (the
technology field is the picker now).

Also `CLAUDE.md`: the module, its direction of dependency, the catalogue's rules, and the
rule for code migrations.

## 7. Tests and acceptance

Executed, all passing at the end:

- `./gradlew :backend:test` on SQLite, `-Pdb=postgres` and `-Pdb=mysql`: 218 tests each
  (16 new)
- `npx vitest run`: 389 tests in 46 files (20 new)
- `npx tsc -b`, `npx eslint src e2e`: clean
- `npx playwright test` against the packaged app: 18 tests, the 15 from before and 3 new;
  the last three full runs in a row passed

Two existing browser tests each failed once in earlier full runs and passed on every rerun:
`full-model.spec.ts` (a name typed before the new form had mounted) and
`model-editor.spec.ts:64` (a visibility check; details not captured). I could not show
whether they were flaky before this change.

| Acceptance criterion | Result | Evidence |
|---|---|---|
| Pre-upgrade data migrates: comma split, order, case, blanks, isolation, no duplicate on rerun; rollback plan | met | `TechnologyMigrationTest` on all three databases; a database made by the previous build with the showcase, upgraded by this build (section 5); section 5 |
| Every owner kind takes 0..n ordered references; duplicate, missing and foreign ids refused | met | `TechnologyApiTest` (person, system, node, instance, relationship; three bad lists; nothing stored) |
| Picker in all editors and create flows; keyboard, cancel, concurrent creation; metadata propagates | met | e2e 2 and 3; admin form checked by hand in Chrome |
| Catalogue CRUD, search, filters, counts, owner navigation; referenced delete blocked | met | e2e 1, `TechnologyApiTest`, `catalogue.test.ts` |
| API and MCP compatibility and round trip; no dual source; filters and diagrams use references | met in part | `GET`→`PUT` round trips in `TechnologyApiTest`; MCP in `McpModelTest`; existing tests still write and read `technology`. **There is no import or export feature in the repository**, so nothing of that kind was built or tested; `GET /model` plus `GET /technologies` carry ids, metadata and order |
| Model, Views and health regressions; screenshots; migration report and rollback recorded | met | all earlier suites; the five final screens compared by eye in Chrome at 1536 pixels, and the catalogue at 600, on the example workspace, no console errors; `screenshots-wp1/` |
| No WP2 or WP3 placeholders | met | one entry in the left pane; no radar, analysis, merge or new findings |

Not verified: dark mode by eye; a screen reader; browsers other than Chrome; dragging rows
by pointer (the arrow buttons are tested; drag uses plain HTML drag and drop); MySQL and
PostgreSQL through the browser (the API suite ran on both).

## 8. Deviations

- **Icons**: names from a closed list instead of brand logos (section 2). The design asks
  for "curated/safe brand logos where available"; none is available in the repository, so
  every technology has a generic icon or its initial.
- **No "⋯" menu on catalogue rows and no pagination.** The design shows both and names no
  action for the menu; the app's other tables have neither. The row itself selects.
- **Arrow buttons stay on the picker's rows.** The screens show drag handles only; the
  contract asks for keyboard reordering, which the buttons provide.
- **In Views the picker always shows its search box**; the diagram screen shows an
  "Add technology" button that opens it.
- **Filters are selects**, labelled "Category: All" and so on, and wrap to a second row at
  1536 pixels.
- **The inspector's Lifecycle and Radar are selects with the chip beside the chosen word.**
- **`technology` remains in the API** as derived text. The specification allows it as
  compatibility; it is not a second store.
- **A name cannot contain a comma.** Not in the specification; it follows from the comma
  rule and makes the derived text exact.
- **The showcase has no catalogue metadata**: its technologies come from its texts, with
  lifecycle unknown and radar unclassified. Setting them would be invented data.
- **The catalogue list is read whole and narrowed in the service**, not paged in SQL, so
  that aliases and usage sort alike on every database. Marked `shortcut:` in
  `TechnologyService.list`.

## 9. Known limitations

- Not live: a change made through MCP or another tab shows on window focus.
- On a freshly arranged, dense diagram two neighbouring line labels can overlap now that
  they carry technologies: the server keeps the same room per label as before.
- Save is not blocked while "Create" in the picker is still running; saving in that moment
  saves without the new technology.
- The picker's search box takes its name from the list library, so a click on the field's
  label does not focus it.
- The technology chips in tables take their icons from the catalogue query; in a test
  without a query client they show initials.
- Aliases and tags are typed with commas between them.
- Usage is counted with one query per assignment table on every catalogue read.
- The admin has no screen for the catalogue itself; its forms use the picker.

## 10. Blockers and incidents

- No blockers.
- While regenerating the API types I ran `pkill -f quarkus-run.jar`, which matches by name,
  not by my own process. Nothing of mine was running at that moment; if another session had
  an instance of the app running then, it was stopped. Afterwards I only stopped processes
  by their recorded pid.
- I started the MySQL and PostgreSQL test containers with `backend/scripts/test-databases.sh`
  and removed them again when done.
