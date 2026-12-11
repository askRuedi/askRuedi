# Handover — WP3 Model Health refinement

Refs #17 (https://github.com/askRuedi/askRuedi/issues/17).

Built on `feat/technology-management` at `f7e4f0a` (WP1, WP2 and their follow-ups). That
branch is checked out in another worktree, so the work was done in this session's worktree
on a branch reset to the same commit. One commit, pushed to `feat/technology-management`
as asked, which updates pull request #21. Screenshots are in `screenshots-wp3/`.

## 1. What is implemented

Three technology rules in the existing health check, and the inspector to read them. No
new engine, endpoint, MCP tool, table or migration.

- **Deprecated technology in use** (warning) and **Retired technology in use** (warning):
  one finding per technology whose lifecycle is Deprecated or Retired and that at least
  one element or relationship has directly. The finding names the technology and lists
  every owner (`owners`), and says how many: "JDBC is Deprecated and still assigned to
  2 relationships."
- **Possible duplicate technology** (suggestion): a technology whose name another
  technology lists as an alias. One finding per such technology.
- **Health page.** An **Errors** figure, always 0 once a check has answered (dash
  before), with a tooltip saying why. A **category** filter (Documentation, Connectivity,
  View coverage, Technology: whatever found something) beside severity and rule.
- **Inspector of a technology finding.** Affected technology (icon tile, name, lifecycle ·
  radar, as the catalogue has it now; links to the catalogue with the technology
  selected), Affected elements (n) and Affected relationships (n) (each links to where it is
  edited in Model; a relationship shows its description), how to resolve it, **Open
  technology** and, when there are owners, **Show usage** (the Usage tab of the technology's
  page). Read-only, as before.

## 2. Decisions

- **The technology rules belong to Model.** `HealthChecks` is Model's interface, and
  Technology may depend on neither Model nor Views (CLAUDE.md). Model already uses
  Technology, so `model.domain.TechnologyHealth` reads the catalogue through
  `TechnologyService.all` and the assignments from the model the check has already read,
  in the same transaction.
- **Aggregation per technology**, for both lifecycle rules and the duplicate rule. The
  finding's id is `<rule>:<technology id>`, its subject the technology's name at check
  time. The owners are listed, and the detail gives the element and relationship counts.
  Owners are distinct direct owners, in model order: elements, then relationships.
- **`Finding` gained two optional fields**: `technology` (id) and `owners` (ids of
  elements and relationships). REST sends `owners: []` and `technology: null` for the
  other rules; MCP leaves them out. The frontend names owners from the model it already
  has; an owner deleted since the check is left out of the list.
- **Stale**: a technology finding is stale when the catalogue no longer has the
  technology (it can only be deleted once unassigned, so this means "resolved and deleted
  since the check"). The stale notice and Recheck are those of WP3 Model.
- **Refresh**: no new mechanism. Technology create, update, merge and delete already
  invalidate everything under `["workspaces", ws]`, which includes the health key; Model
  saves call `recheck`; MCP changes arrive on window focus or Recheck. Not live.
- **Errors figure.** The model-module and technology designs show an error count. There
  is no error severity (the services refuse what would be an error), so the figure is not
  a count of findings: it reads 0 only when a check has answered, and its tooltip says
  structural errors are refused when written. "Elements checked" stays as the fourth
  figure.

## 3. Rule decision matrix

Every rule of the check, old and new, against `SHARED.md`'s eligibility contract.

| Candidate | Decision | Enforceability evidence | Reachable scenario | Severity | Action | Test |
|---|---|---|---|---|---|---|
| Deprecated technology still assigned | **implemented** `deprecated_technology_in_use` | lifecycle is free to change while assigned; delete of an assigned technology is refused, so it stays | set JDBC Deprecated while two relationships have it (REST, MCP `technology_update`, app form) | warning | Open technology, Show usage, owner links | `TechnologyHealthTest` 1, 3, 7, 8; `Health.test.tsx`; e2e `technology-health.spec.ts` |
| Retired technology still assigned | **implemented** `retired_technology_in_use` | same; CLAUDE.md says a retired technology keeps its assignments | set Retired while assigned | warning | same | `TechnologyHealthTest` 2, 7; e2e |
| Missing technology for applicable owner | **kept** `missing_technology` (WP1 audit) | the list may be empty on every write path and after the migration | container or component without technologies (Audit Log) | warning | Open element | `HealthApiTest`, `TechnologyApiTest` "asked of containers and components only" |
| Potential semantic duplicates | **implemented, conservative**: `technology_name_is_alias` only | an alias equal to another technology's name is not refused (`validated` removes only the own name); a name always wins in `resolve`, so the alias is dead | create Postgres, then PostgreSQL with alias "Postgres" | suggestion | Open technology (merge from its page, or remove the alias) | `TechnologyHealthTest` 4, 5; e2e |
| Two technologies sharing an alias | **excluded** | allowed by design (`Technology.aliases`: "a search then shows both"); a text naming it is refused at write | — | — | — | `TechnologyApiTest` "alias of several is refused"; `TechnologyHealthTest` 4 asserts no finding |
| Name similarity (Postgres / PostgreSQL 16 without alias) | **excluded** | not deterministic enough; the spec forbids proposing merges from look-alikes (WP2) | — | — | — | — |
| Unclassified radar recommendation | **excluded** | reachable, but it is the migration default: every technology made from text, all of the showcase's, starts unclassified. The overview's "Unclassified radar" figure and the catalogue filter show it neutrally | — | — | — | e2e asserts no finding for LLM API |
| Unclassified category | **excluded** | same reason; category is optional | — | — | — | — |
| Unused technology | **excluded** | planned/assessed/retired technologies are legitimately unused; shown as the catalogue's `usage=unused` filter and the overview's attention row worded as "possibly planned" | — | — | — | — |
| Hold technology in use | **excluded** | radar is independent of use (CLAUDE.md); no inference from recommendation | — | — | — | `TechnologyHealthTest` 2 asserts no finding |
| Dangling technology reference | **excluded** | foreign keys on both assignment tables; delete of an assigned technology answers 409 | — | — | — | `TechnologyApiTest` "assigned cannot be deleted", `TechnologyHealthTest` 7 |
| Duplicate assignment on one owner | **excluded** | primary key (owner, technology); ids given twice refused 400 | — | — | — | `TechnologyApiTest` "ids given twice, unknown or of another workspace are refused" |
| Technology of another workspace | **excluded** | service checks under the workspace lock | — | — | — | same test |
| Invalid order | **excluded** | position is written by the service from the list; no gap is observable | — | — | — | `TechnologyApiTest` "ordered list, and the order can change" |
| Invalid lifecycle / radar / category / icon | **excluded** | parsed by the service, 400 otherwise | — | — | — | `TechnologyApiTest` "metadata is validated" |
| Invalid containment, cycle, dangling relationship end | **excluded** (since WP3 Model) | services refuse; FKs | — | — | — | `HealthApiTest` "writes that break an invariant are still refused" |
| Missing element / relationship description | **kept** | optional on every path | — | warning | Open element / relationship | `HealthApiTest`, `HealthRulesTest` |
| Element missing from view | **kept** | an element added after the view; dismissal and hand removal respected (not integrity errors) | — | warning | Open affected view | `HealthApiTest` |
| Unconnected element | **kept** | no relationship needed | — | suggestion | Open element | `HealthApiTest`, `HealthRulesTest` |
| Missing component view | **kept** | views are optional | — | suggestion | Open element | `HealthApiTest` |
| Missing ownership | **excluded** (since WP3 Model) | no ownership field | — | — | — | — |

No rule was removed: the six existing rules are all reachable (WP1 section 4 and WP2
section 5 audited them; nothing in WP3 changes their write paths). There were no
unreachable health checks or artificial fixtures left to remove: WP3 Model had already
dropped its three error rules.

## 4. Contracts

- `GET /api/workspaces/{ws}/model/health` and MCP `model_health`: unchanged shape, plus
  `Finding.technology?: string | null` and `Finding.owners?: string[]`. Three more entries
  in `rules`, category `Technology`. The tool description and `modeling_guide` mention the
  new rules.
- Finding ids: `deprecated_technology_in_use:<technology>`,
  `retired_technology_in_use:<technology>`, `technology_name_is_alias:<technology>`.
- Order: warnings, then suggestions; within one severity Model's rules (order 10), then the
  technology rules (15), then Views' (20); then by subject.
- Links: technology → `technologyHref` (catalogue, inspector open); usage → `detailHref(…,
  "usage")`; element → `scopeHref`; relationship → `inventoryHref("relationships", …)`.
- Authorization: unchanged. No users or permissions; the check reads one workspace through
  workspace-scoped services (`TechnologyHealthTest` "findings stay in their workspace").
- Reusable: `TechnologyRules.findings(model, catalogue)` is pure and can be tested without a
  database; `isStale(finding, model, technologies?)`.

## 5. Files

New: `backend/.../model/domain/TechnologyHealth.kt`,
`backend/src/test/.../TechnologyHealthTest.kt`, `frontend/e2e/technology-health.spec.ts`,
this file, `screenshots-wp3/`.

Changed: `model/domain/Health.kt` (`Finding.technology`, `owners`; `finding()`),
`model/mcp/ModelTools.kt`, `model/mcp/ModelGuide.kt`; `frontend/src/api/schema.d.ts`
(regenerated from the running app, two lines), `modules/model/health.ts` (category filter,
stale technology), `Health.tsx` (Errors figure, category filter, `TechnologyAffected`,
actions), `testHealth.ts`, `health.test.ts`, `Health.test.tsx`; `CLAUDE.md` (where the
technology rules live, and that a rule is added only for a storable state).

No migration, no configuration. Deploying is starting the new version; rollback is
starting the previous one (the report gains two optional fields; an older app ignores them).

## 6. Tests and acceptance

Executed, all passing at the end:

- `./gradlew :backend:build` (SQLite): **239** tests (8 new in `TechnologyHealthTest`)
- `./gradlew :backend:test -Pdb=postgres` and `-Pdb=mysql`: **239** each
  (containers started with `backend/scripts/test-databases.sh up`, removed afterwards)
- `npx vitest run`: **477** tests in 53 files (6 new)
- `npx tsc -b`, `npx eslint src e2e`: clean; changed files formatted with Prettier
- `npx playwright test` against the packaged app: **23** tests (22 from before, 1 new),
  covering Model editor and explorer (model-module WP1, WP2), Model health (WP3), the
  technology catalogue and picker (WP1), overview, radar, usage and merge (WP2), Views, admin,
  and REST/MCP read-back (`full-model.spec.ts`, `views.spec.ts`)

What the tests show, against the acceptance list of `WP3-TECHNOLOGY-HEALTH.md`:

| Requirement | Result | Evidence |
|---|---|---|
| Rule decision matrix | met | section 3 |
| Each implemented finding reproduced with supported mutations and gone after correction | met | `TechnologyHealthTest`: unassign / delete owner, lifecycle back to active or unknown, merge, alias removed; e2e: lifecycle changed in the app's form, merge by API + Recheck |
| Excluded impossible findings: write rejection tests | met | existing `TechnologyApiTest` and `HealthApiTest` cases named in section 3, all passing; `TechnologyHealthTest` 7 (assigned delete refused) |
| Deprecated / retired assignments | met | tests 1, 2 |
| Lifecycle / radar independence | met | test 2: Hold + Active no finding, Retired + Adopt a finding |
| Rename / reorder | met | test 3 (rename keeps id, subject follows); owners listed in model order (test 2) |
| Merge / delete | met | tests 3, 4, 7; e2e |
| Migration | met by reasoning | no migration in WP3; the migration's default (unknown, unclassified) produces no technology finding: the showcase, made from text, has exactly one finding, as before (packaged app, `02-showcase-health.png`) |
| Permissions / tenant separation | met | test 6; no permissions exist |
| Stale finding handling | met | `Health.test.tsx` (technology no longer in the catalogue; owner deleted since the check); e2e (finding no longer reported after the lifecycle change) |
| Links | met | e2e: relationship link opens it in Model, Show usage opens the Usage tab, Open technology opens the catalogue's inspector |
| Refresh after UI/API/MCP mutations | met | e2e (UI change, API merge + Recheck); MCP report equals REST (test 8) |
| Browser verification of the health screen | met | `01-technology-finding.png` against `assets/technology-health.png` at 1536 px; showcase at 1536 and 600 px, no console errors |

Not verified: a screen reader; dark mode by eye; browsers other than Chrome.

## 7. Deviations from the design

- **No "Missing radar recommendation" finding** (the asset's LLM API row): excluded under
  the eligibility contract, section 3.
- **The "Missing technology assignment" row is the existing rule** with its existing title
  "Missing technology".
- **Four figures**, Errors first and Elements checked kept; the asset has three.
- **Rule filter kept** beside the asset's category filter.
- **Table layout of WP3 Model kept**: Severity, Finding, Affected, View columns; no second
  line under the finding's title. The filter row wraps at 1536 px.
- **Inspector heading "Validation finding"** and closing advice sentence kept from WP3
  Model; the asset says "Finding".
- **Affected technology links to the catalogue** with the technology selected; the asset's
  chevron row has no stated target.

## 8. Known limitations

- The duplicate rule only sees an exact alias-to-name match (case-insensitive); it does
  not find "Postgres" vs "PostgreSQL 16" without an alias. That is deliberate.
- A finding lists all owners; a technology on hundreds of owners gives a long inspector
  list (no paging), like the other lists.
- The technology finding's subject is the name at check time; a rename shows after the
  next check (the inspector shows the current name at once).
- WP1's, WP2's and Model WP3's limitations still apply.

## 9. Blockers and incidents

- No blockers.
- `feat/technology-management` is checked out in another worktree; this work sits on this
  session's worktree branch at the same base. To commit it to the feature branch, commit
  here and fast-forward `feat/technology-management` (or cherry-pick) once authorized.
- `npm ci` was run in `frontend/` (the worktree had no `node_modules`).
- The full e2e run with `RUEDI_SCREENSHOTS` set also wrote WP2's screenshots into
  `screenshots-wp3/`; those copies were deleted. A helper script wrote two screenshots to a
  wrong relative path (`.claude/worktrees/docs/…`); they were moved here and that folder
  was removed.
- The packaged app ran on ports 18192 (e2e) and 18193 (showcase check, API type
  generation) with scratch databases, and was stopped by its own pid.

## 10. Issue #17

All three work packages are now implemented on the branch. Use `Closes #17` in the pull
request only after the owner has reviewed WP3 and the issue's own acceptance criteria have
been checked against it; until then `Refs #17`.
