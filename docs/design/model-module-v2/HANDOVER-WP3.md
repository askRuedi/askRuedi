# Handover — WP3 Model health

Branch `feat/model-health`, off `master` at `c86af0f` (WP2 with its two follow-up commits):
one commit for the implementation, one for this document.

Unlike WP1 and WP2, WP3 changes the backend: there was no place that listed findings across
a workspace, so one was added. The database schema is untouched; there is no migration.

## 1. What is implemented

**The check (backend).** `HealthService.check(workspace)` reads the model once, runs every
rule and answers with a `HealthReport`: when it was made, how many elements it looked at,
the count per severity, the rule catalogue and the findings. It is reachable as
`GET /api/workspaces/{workspace}/model/health` and as the MCP tool `model_health`
(read-only); `modeling_guide` mentions it. It only reads.

**Explorer (left).** A third shortcut, **Model health**, below All relationships, on every
page of Model. Beside it stands the number of warnings, also said in words for a screen
reader ("Model health, 3 warnings"). No number while there is no answer or after a failed
check.

**Workspace (middle)**, `?all=health`. A page of its own, without tabs:

- Three figures from the one report: Warnings, Suggestions, Elements checked. A dash while
  there is nothing to show.
- A table: Severity (icon and word), Finding (the rule's title), Affected (path of the
  element, or "source → target"), View. Warnings first, then suggestions; within one
  severity by rule, then by subject, then by id.
- Search (rule title, subject, view, detail), filters by severity and by rule (the rules
  that found something), "Clear filters". They are kept per browser tab like WP2's.
- The line below says "2 of 5 findings shown · 1 selected · Checked at 14:03:22"; the
  figures above never follow the filters.
- "Recheck model" reads the model and the check again.
- States: checking (no result yet), failed (an alert; with an earlier result it says that
  what is shown is that earlier check, not the current state), no findings, nothing
  matches the filters ("Show all").

**Inspector (right)**, `?all=health&finding=<id>`. Read-only:

- "Validation finding", severity and category, the rule's title, what was found, why the
  rule exists, the affected element or relationship as a link, the affected view as a
  link, how to resolve it, and one action: **Open element**, **Open relationship** or
  **Open affected view**.
- A closing sentence says that this is advice ("not an error: the model is sound without
  it").
- A finding the check no longer reports: "This finding is no longer reported…" with "Show
  all findings".
- A finding whose element or relationship has left the model since the check: a stale
  notice with "Recheck model", and no action that would lead nowhere. Its row says "No
  longer in the model".

Nothing is repaired, deleted or created from the health page.

## 2. Architectural decisions

- **One service, in Model, with an extension point.** Model may not depend on Views, and
  two of the rules need views. `HealthChecks` (in `model.domain`, like `ElementDependents`)
  is implemented by `ModelHealth` and by `ViewHealth` in Views. `HealthService` collects
  them by CDI, de-duplicates by finding id and sorts. A later module adds a class.
- **No error severity.** A first version had three error rules (invalid containment,
  dangling relationship endpoint, invalid relationship ends). They were removed: the
  services refuse every such write, so the rules could never fire through the UI, REST or
  MCP. The specification asks to enable a rule only where it applies to the actual domain.
  The services are unchanged, so integrity is enforced as before.
- **View coverage is the view's own notice.** `ViewService.pendingAll` returns what each
  view's notice reports (`Pending.add`). An element taken off a view by hand, or dismissed
  there, is stored as removed and never pending, so it is no finding. No second rule about
  what fits a view exists.
- **The catalogue travels with the report.** Titles, explanations and resolutions are in
  `HealthReport.rules`, so the app and an agent read the same words and the frontend knows
  no rule by name.
- **Stable ids.** A finding's id is `<rule>:<element or relationship id>[:<view id>]`.
  Selection, de-duplication and the address use it; names are only shown.
- **The page is a third "inventory"**, as WP2's handover proposed: `Inventory` gained
  `"health"`, so the shortcut, its marking and the root-wins rule came for free.
- **Views links without Model importing Views.** A new subject, `FINDING_VIEW_SUBJECT`;
  Views contributes a link (place `details`) and the action (place `actions`) for it.
- **Refresh.** The health query has its own key, `["workspaces", ws, "health"]`.
  `useRefresh` (every Model mutation) invalidates it; Views calls `recheck` when a view's
  elements change or a view is created, renamed or deleted. A change from outside (MCP,
  another tab) arrives like every query here: on window focus, or with "Recheck model".
  Not real time.

  The key is deliberately **not** under the model's key. A first version was; every save
  then also waited for the check, and a form that unmounts when the model changes lost its
  follow-up (after deleting a relationship the details stayed on "not in the workspace").
  `model-editor.spec.ts` caught it.

## 3. Rules

Enabled:

| Rule id | Severity | Category | Applies to | Provenance |
|---|---|---|---|---|
| `missing_element_description` | Warning | Documentation | people, systems, containers, components | C4; `modeling_guide` "Guidance, not enforced" |
| `missing_relationship_description` | Warning | Documentation | every relationship | same |
| `missing_technology` | Warning | Documentation | containers, components | same |
| `element_missing_from_view` | Warning | View coverage | per view and element | `ViewService` `Pending.add` |
| `unconnected_element` | Suggestion | Connectivity | people, systems, containers, components | new |
| `missing_component_view` | Suggestion | View coverage | containers that have components | new |

Severity rationale: a **warning** is what C4 asks for or what a view's own rule reports. A
**suggestion** is a hint that is often intentional. There is no error severity.

Against false positives:

- An element counts as connected when anything inside it has a relationship.
- A deployment is not asked for descriptions, technologies or relationships; an instance
  has no description of its own.
- A component view is only suggested for a container that has components.
- Dismissed and hand-removed elements are not reported as missing from a view.

Deferred:

- **Structural integrity (containment, cycles, relationship ends).** Not applicable: see
  section 2. Untested and open: whether two concurrent, individually valid writes (move A
  into B while a relationship between A and B is created) can store an invalid state. If
  they can, that is a defect to fix in the services.
- **Missing ownership.** The model has no ownership field, and the specification forbids
  adding one for this check.
- **Missing container view / context view** for a system: not in the catalogue.
- **A view's `Pending.remove` and `conflicts`.** They are about the view, not the model;
  the view's notice shows them.
- **Invariants only the database guards** (unique names, an element's group belonging to
  its parent, an instance's `instanceOf`): constraints make them impossible to store.

## 4. Files

New:

| File | What |
|---|---|
| `backend/.../model/domain/Health.kt` | `Severity`, `HealthRule`, `Finding`, `HealthReport`, `HealthChecks`, `ModelLabels`, `HealthService` |
| `backend/.../model/domain/ModelHealth.kt` | `ModelRules` (pure, four advisory rules) and Model's `HealthChecks` |
| `backend/.../views/domain/ViewHealth.kt` | Views' `HealthChecks` |
| `frontend/src/modules/model/health.ts` | `filterFindings`, `isStale`, `targetOf`, severity labels |
| `frontend/src/modules/model/Health.tsx` | `HealthPanel`, `FindingDetails`, `HealthCount` |
| `frontend/src/modules/views/FindingView.tsx` | Views' link and action for a finding's view |
| tests | `HealthRulesTest.kt`, `HealthApiTest.kt`, `health.test.ts`, `Health.test.tsx`, `testHealth.ts`, `e2e/model-health.spec.ts` |

Changed:

| File | What |
|---|---|
| `ViewService.kt` | `pendingAll(workspace)` |
| `ModelResource.kt` | `HealthResource` |
| `ModelTools.kt`, `ModelGuide.kt` | `model_health`; a sentence in the guide |
| `McpTest.kt` | the tool list has 33 tools |
| `api/schema.d.ts` (regenerated), `types.ts`, `client.ts` | the report and `model(ws).health()` |
| `model/queries.ts` | `useHealth`, `recheck`; `useRefresh` is exported and rechecks |
| `model/useModel.ts` | `Inventory` has `"health"`; `finding` from the address |
| `model/Inventory.tsx` | the third entry and its content |
| `model/panes.tsx` | the count beside the shortcut; `FindingDetails` in the details pane |
| `model/kinds.ts` | `FINDING_VIEW_SUBJECT` |
| `views/queries.ts`, `views/index.ts` | recheck after a view changed; the contribution |
| `e2e/model-explorer.spec.ts`, `useModel.test.ts` | three shortcuts; `all=health` is a place |
| `CLAUDE.md` | one ground rule about the health check |

## 5. Contracts

- REST: `GET /api/workspaces/{workspace}/model/health` → `HealthReport`; 404 `not_found`
  for an unknown workspace.
- MCP: `model_health(workspace)` → the same report, compact.
- Address: `?all=health`, `?all=health&finding=<id>`. Ignored when `scope` is present.
- Navigation from a finding: element → `scopeHref(id)`; relationship →
  `inventoryHref("relationships", { relationship: id })`; view → `viewHref(ws, id)`,
  written by Views.
- Authorization: the app has no users or permissions. The boundary is the workspace: the
  check reads through `ModelService` and `ViewService`, both scoped by workspace key.

## 6. Tests and acceptance

Executed, all passing:

- `./gradlew :backend:test` (Java 25, SQLite) — 202 tests (13 new)
- `npx vitest run` — 369 tests in 43 files (22 new)
- `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint src e2e` — clean
- `npx playwright test` against the packaged app — 15 tests: the 11 of WP1, WP2 and
  before, and 4 new in `model-health.spec.ts`

Commands as in WP1's handover.

| Acceptance criterion | Result | Evidence |
|---|---|---|
| Shortcut everywhere in the explorer, accurate warning count | met | e2e 1 (count before and after each fix, on a scope and in a list), `Health.test.tsx` |
| Totals, filters and selection from real, de-duplicated results | met | `HealthApiTest` (counts and order from the model), e2e 1 (figures against REST) |
| Recheck, loading, failure, no findings, filtered-empty; a failed check is not healthy | met | `Health.test.tsx`, e2e 3 and 4 |
| Actions navigate to the element, relationship or view; nothing destructive | met | e2e 1 and 2; the inspector has no inputs |
| Fixes refresh findings and counts; intentional omissions are no errors | met | e2e 1 (save), e2e 2 (Add, Dismiss), `HealthApiTest` (dismiss, hand removal) |
| Advisory vs blocking, stale selections, refresh after mutations, workspace boundary | met in part | all rules are advisory; blocking rules stay in the services (`HealthApiTest` "writes that break an invariant are still refused"); the rest: `HealthApiTest`, e2e 3 and 4 |
| Integrity enforced independently of health | met | services unchanged; same test |
| Regression for WP1, WP2, Views and MCP | met | all earlier specs and suites green |

The page was compared with `model-health.png` in Chrome on the showcase workspace at
1536 px and 600 px; no console errors. The untouched showcase has exactly one finding:
Audit Log is missing from "Online Shop: containers", as in the mockup.

Not verified: MySQL and PostgreSQL (no schema change; the check reads through the
services); browsers other than Chrome; a screen reader; dark mode by eye.

## 7. Deviations from the specification

- **No ownership rule**: see section 3.
- **No error rules, no Errors figure**: see section 2. The catalogue's two error rules and
  the "error" count of the workspace text are not built.
- **Search and filters instead of the mockup's "All findings (5)" box**; the number of
  findings stands below the table, as in WP1's and WP2's tables.
- **A View column** in the table, for the "relevant scope/view" the text asks for.
- **"Open element" opens the element's own scope**, not a tab chosen per rule: the
  frontend knows no rule by name.
- **A resolved finding's selection is not removed from the address.** The inspector says
  it is no longer reported and offers "Show all findings"; changing the address behind the
  user's back would break Back.
- **Colours**: warnings and suggestions use Tailwind's amber and sky, as the app has no
  warning or info token.

## 8. Known limitations

- Not live: a change made through MCP shows on window focus or "Recheck model".
- `pendingAll` reads the cards of each view with one query per view.
- Every model mutation triggers one health request while Model is open.
- "Checked at" is the server's time of the check, shown in the browser's time zone.
- The table is not paginated or virtualised, like the other tables.
- WP1's and WP2's limitations still apply.

## 9. Integrated review of WP1–WP3

Found and fixed:

- Three error rules that could never fire were built and then removed (section 2).
- The regression described in section 2 (a save waited for the check), caught by WP1's
  relationship test.
- `model-explorer.spec.ts` and `useModel.test.ts` asserted that there are two shortcuts
  and that `all=health` names nothing; both now state the new behaviour.

Checked in the browser tests: unsaved-change protection asks when leaving a form for the
health page; Views' "Open in Model" and Model's "Open in Views" work as before.

Checked by reading the code only, not by a test: deleting from the tree while on the health
page keeps the page (the tree's `clear()` writes the health address without the finding);
the three root pages share one header, one marking and one address rule.

Left as it is: groups (WP1 section 9) — untouched, and no rule looks at them.

## 10. Improvement opportunities

- A warning or info colour token, then drop amber and sky.
- Links from a finding to a filtered list ("all containers without technology"); needs
  addressable filters (WP2 section 8).
- An ownership rule once the model has ownership.
- Reporting a view's conflicts as findings, if wanted.
- Pushing changes to open browsers, which would make the count live.
