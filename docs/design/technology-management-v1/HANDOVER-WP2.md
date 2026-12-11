# Handover — WP2 Technology intelligence

Refs #17 (https://github.com/askRuedi/askRuedi/issues/17). The issue stays open: this is the
second of three work packages. WP3 (technology findings in Model Health) is not started.

Built on the WP1 commits (`a726112`), on the branch `feat/technology-management`, which is
pushed; pull request #21 carries WP1 and WP2. The remote branch was renamed from
`worktree-bridge-cse_01CcFVDNSRYbAZkJimUjKN3b` as asked; GitHub closed draft PR #20 on that
rename, so #21 replaces it (section 9). `master` was merged into the branch once, after it
took the colours of workspaces and groups (section 9). Screenshots of the result are in
`screenshots-wp2/` beside this file.

## 1. What is implemented

**Navigation.** The left pane of Technologies has four entries, in this order: Overview,
Catalogue, Technology radar, Usage analysis. Catalogue is the default. Nothing else is in
that pane. A technology's own page keeps Catalogue marked.

**Overview** (`?page=overview`). Four figures (unique technologies, in use, unclassified
radar, deprecated in use), the six most used technologies as bars, the catalogue by category
as a ring with a legend, "Requires attention" (each deprecated or retired technology that is
still assigned; technologies without a recommendation; unused technologies, worded as
possibly planned), and the two totals of direct assignments. Every figure, bar, legend row
and attention row is a link: to the catalogue filtered to what it counts, to the usage of
that technology, or to the usage analysis. No inspector, no history, no score.

**A technology's page** (`?technology=<id>&tab=overview|usage|related`), reached from the
catalogue's rows (the arrow at the end of a row), from the inspector, from the overview and
from the matrix. Header with icon, category, lifecycle and radar chips; three tabs.
Overview: elements, relationships, systems; the systems with their counts; the elements.
Usage: elements and relationships in two tables, each with the position in the owner's list
("3 of 4"), a link to the owner in Model, and for an element the views that show it (what
the Views module says about the element; nothing is created). Related technologies: what is
assigned on the same owners, with the number of shared owners. The inspector beside it is
the same editable form, without its Usage section.

**Radar** (`?page=radar`). The Zalando Tech Radar, drawn by its own code and left as it
draws: each sector's legend beside its quarter of the radar, its ring names, its footer. The
owner asked for it after a first version with a radar of the app's own. The page has the
usual title and subtitle, the filter row (category, system, lifecycle, in use, radar), the
radar over the whole width, and below it a box with the unclassified technologies, which
are on no ring. The radar's own title is left empty. A picked technology (a blip, a legend
line, an unclassified entry) opens in a sheet over the radar, with the same editable form;
there is no pane beside the radar, so it never gets narrower. Saving another
recommendation draws the radar again with the blip on its new ring.

**Usage analysis** (`?page=usage`). Elements or relationships as rows, technologies as
columns, a tick where the owner has the technology directly. Rows include owners without
any technology. Filters: system, element kind, category, lifecycle, radar, a search over
owners and technologies, and a searchable list to choose the columns. Without a choice the
columns are the eight technologies most assigned among the rows. Rows are grouped by
software system when no system is chosen. Totals per row and column and a line that says
what is shown and counted. A second form, List, has one line per assignment with its
position. Below: the five most co-assigned pairs and the workspace's two totals.

**Merge.** "Merge…" on a technology's page opens a dialog: the technology that stays, a
searchable list to tick the ones to merge into it, the impact counted by the server, one
choice per metadata conflict (keep the target's value, or take a source's), and a checkbox
to keep the source names as aliases. Nothing is proposed for looking alike.

## 2. Decisions

- **One source for every figure: the owners report.** `TechnologyUsers` (the interface Model
  implements for the catalogue) gained `owners(workspaceId)`: every element and relationship
  with its direct technology ids in order, its place, and its software systems. It is served
  as `GET /technologies/usage` and `technology_usage`. The frontend derives every figure of
  WP2 from this and the catalogue, in one file of pure functions (`usage.ts`). This keeps
  the rule that Technology depends on neither Model nor Views, in both halves.
- **Links across modules go through the shell.** `RuediModule.hrefOf(workspace, subject,
  id)` and `useHrefOf`: Model answers for `element` and `relationship`. The Technologies
  pages link to owners without knowing Model's addresses.
- **Views are shown by the Views module.** The Usage tab renders the shell's
  `DetailSections` for subject `element`, which is where Views already lists the views of an
  element. Technology imports nothing of Views.
- **Addresses.** The page is `?page=`; a filter a link asks the catalogue for is
  `?category=`, `?lifecycle=`, `?radar=`, `?usage=used|unused`. Such a filter holds until the
  user changes a filter; then the catalogue's own kept filter takes over.
- **Radar mapping** (as `SHARED.md` asks, with the fallback named): Language and Framework /
  library → Languages & frameworks; Data / storage → Data & storage; Platform / runtime and
  Tool → Platforms & operations; Protocol / integration, **Other and no category** →
  **Integration & other**. Unclassified is never plotted. On the radar: languages top left,
  data top right, platforms bottom left, integration bottom right.
- **The radar is Zalando's `radar.js`, vendored.** It is not on npm, so it is in
  `frontend/src/vendor/zalando-tech-radar/` at a named commit, with three marked changes
  that loading it as a module needs (d3 imported, the function exported, one loop variable
  declared). New dependencies: `d3-selection`, `d3-force`, `d3-shape`, the parts of d3 it
  uses. `Radar.tsx` is the only caller.
- **Nothing the radar draws is changed.** It gets its entries and its own options only:
  quadrant and ring names, Zalando's ring colours, `links_in_new_tabs: false`, `scale`, and
  `colors` with the app's theme variables (`--background`, `--border`, `--muted`), so the
  radar follows light and dark mode. Layout, fonts, sizes, legend and footer are its
  defaults. The one thing outside its options: the svg has the class `fill-foreground`,
  because the radar gives its legend text no colour and it would be black on a dark ground.
  An earlier attempt that moved the legend, removed the footer and enlarged the text was
  rejected by the owner and is gone.
- **Size.** The radar is made for 1450 by 1000 pixels. `scale` is the page's width over
  1450, at most 1, in steps of 0.02, and follows the page's width. At 1536 pixels of window
  that is 0.76; from about 1900 it is one to one.
- **Radar placement and numbers are Zalando's.** Places come from its seeded random start
  and a collision simulation: the same list of entries gives the same picture. Numbers run
  by sector, then ring, then name. **A filter redraws and renumbers.** The blips settle
  over about a second after each drawing.
- **Picking.** Every entry's link is `#<technology id>`; a click or Enter on a blip or a
  legend line is caught on the svg and selects the technology in the app's address. The
  legend lines are links, which is the keyboard path.
- **A sheet, not a pane, on the radar page.** `hasDetails` is false there; `Radar.tsx`
  shows `TechnologyForm` in the app's `Sheet`. Escape or its close button returns to the
  radar; unsaved changes ask first, as everywhere.
- **Systems of an owner** (as WP1 defined): the software system an element is or is inside;
  for a relationship those of both ends. External systems count, people do not, deployment
  elements belong to none. A relationship between two systems stands under both groups of
  the matrix and counts in both systems of a technology's page; totals count it once, and
  the page says so where it applies.
- **Merge is one transaction under the workspace lock.** Order: redirect the assignments
  (Model's `replace`), delete the sources, then apply the metadata. A failure anywhere rolls
  all of it back. The foreign keys of the assignment tables would refuse the delete if any
  assignment still pointed at a source.
- **Position after a merge**: in each owner's list every source becomes the target, then
  the list keeps the first occurrence. So the target stands where the earliest of them (a
  source, or the target itself) stood, and the rest keeps its order.
- **Owners changed by a merge get a new version** and `updatedAt`, so someone who still has
  the old owner open is told `stale_version` when they save, as with any other change.
- **Metadata policy**: the target keeps its own values. `conflicts` lists the fields in
  which a source says something else; "says nothing" (unknown, unclassified, empty) is no
  conflict. A caller settles one by sending the wanted value in `fields`. Aliases are added
  only with `aliases: true`: then the sources' names and aliases become aliases of the
  target, so the old-style text "Postgres" resolves to the target afterwards.
- **The target's `version` is optional in a merge** and checked when given. The app sends
  it.
- **No new Model Health rules** (section 5).

## 3. Contracts

REST, under `/api/workspaces/{workspace}`:

| Call | Notes |
|---|---|
| `GET /technologies/usage` | `{ owners: TechnologyOwner[] }`: every element and relationship, also without technologies |
| `POST /technologies/{id}/merge` | body `TechnologyMergeRequest`; answers `TechnologyMerge` with `200` |

```
TechnologyOwner      { id, type: "element"|"relationship", kind, name, path, systems: [{id, name}], technologies: [id] }
TechnologyMergeRequest { sources: [id], version?, fields?: { name, description, category, lifecycle, radar,
                         icon, website, notes, radarRationale, reviewDate }, aliases = false, dryRun = false }
TechnologyMerge      { target, sources, sourceAssignments, affectedOwners, duplicatesRemoved,
                         targetAssignments, conflicts: [{ field, target, sources: [{ id, name, value }] }], merged }
```

`name` of a relationship is "Source → Target", its `path` its description. `kind` of a
relationship is `relationship`. `duplicatesRemoved` is the source assignments that do not
become a new assignment of the target; `targetAssignments` is the count after the merge.

Errors of a merge: `400 validation_failed` on `sources` (empty, the target itself, an id
twice, an id that is not a technology of this workspace) or on a field of `fields`;
`404 not_found` for the target; `409 stale_version`; `409 name_taken` when `fields.name`
is taken.

MCP (40 tools, 2 new): `technology_usage` (optional `technology` narrows to its owners) and
`technology_merge` (`target`, `sources`, `dryRun`, `version`, `aliases`, `category`,
`lifecycle`, `radar`, `description`; marked destructive). The guide's Technologies section
describes both.

Reusable for WP3: `TechnologyService.owners`, `TechnologyUsers.owners`; frontend
`useOwners`, `useUsageData`, everything in `usage.ts` (`ownersOf`, `systemsOf`, `relatedTo`,
`pairs`, `portfolio`, `radarEntries`, `matrix`), `detailHref`, `technologiesHref`, `useHrefOf`,
and `parts.tsx` (`Card`, `Count`, `RowLink`, `Tabs`, `PageHeader`).

Authorization: unchanged. The app has no users or permissions; the boundary is the
workspace, and a merge refuses ids of another workspace.

Invalidation: the owners query lies under the catalogue's key, so everything that already
refreshed the catalogue (a change to a technology, a save of an element or relationship)
refreshes usage too. A merge refreshes the catalogue and everything else of the workspace.
Not live: a change by an agent shows on window focus, as before.

## 4. Files

New, backend: `TechnologyIntelligenceTest.kt`.

Changed, backend: `technology/domain/Technology.kt` (`TechnologyOwner`, `OwnerSystem`,
`TechnologyMerge`, `MergeConflict`, `MergeValue`, two more methods on `TechnologyUsers`),
`TechnologyService.kt` (`owners`, `merge`, `conflicts`; the row update moved to `store`),
`technology/rest/TechnologyResource.kt`, `technology/mcp/TechnologyTools.kt`,
`model/domain/TechnologyAssignments.kt` (`owners`, `replace`); tests `McpTest`,
`McpModelTest`.

New, frontend: `vendor/zalando-tech-radar/radar.js` and `radar.d.ts`;
`modules/technology/usage.ts` and `usage.test.ts`, `parts.tsx`,
`Overview.tsx`, `Radar.tsx`, `UsageAnalysis.tsx`, `TechnologyDetail.tsx`, `MergeDialog.tsx`;
`e2e/technology-example.ts`, `e2e/technology-intelligence.spec.ts`.

Changed, frontend: `api/schema.d.ts` (regenerated), `types.ts`, `client.ts`;
`shell/module.ts`, `shell/ModulesContext.ts` (`hrefOf`); `modules/model/index.ts`;
`modules/technology/panes.tsx` (navigation, pages, filter from the address, the row's
link), `catalogue.ts` (addresses), `queries.ts` (`useOwners`, `merge`), `index.ts`,
`TechnologyForm.tsx` (`usage`).

Also `frontend/package.json` and its lock file (three d3 packages), `.prettierignore`,
`THIRD-PARTY-NOTICES.md`, `CLAUDE.md` (scope, the counting rule, the merge rule, the radar, `hrefOf`) and this folder's
`screenshots-wp2/`.

No migration of WP2's own. No configuration. Deploying is starting the new version; rolling
back is starting the previous one. A merge that was made is not undone by a rollback of the
code.

**WP1's two migrations were renumbered** when `master` was merged in: `master` had taken
the versions `202612091000` and `202612091100` for its colours, so the technology
migrations are now `V202612091200__technology_create.sql` and
`V202612091300__model_technologies_from_text`. They run after the colours. A database that
an earlier build of this branch already migrated (a developer's own, nothing released)
has the old versions in `ruedi_schema_history` and will not start with this one: start it
on a fresh database, or delete the two technology rows from that table and drop the three
technology tables first.

## 5. Model Health: reachability

WP2 adds no rule, as its specification says. The six existing rules were looked at again
against what WP2 adds:

- A merge cannot produce a state a rule would need: it leaves no reference to a removed
  technology (foreign key; `TechnologyIntelligenceTest` checks that no owner refers to one),
  no technology twice on an owner (primary key; the list is made distinct before it is
  written), and no technology of another workspace (refused).
- `missing_technology` stays reachable and unchanged: a merge replaces, it never empties a
  list.
- Nothing shown on the overview is a finding. "Requires attention" is worded as facts, and
  unused is worded as possibly planned. Whether deprecated-in-use or unclassified become
  health findings is WP3's decision; both are reachable through `technology_update` and
  ordinary assignment.

## 6. Tests and acceptance

Executed, all passing at the end:

- `./gradlew :backend:build` (SQLite): 231 tests after the merge with `master` (in this work
  package: 8 in `TechnologyIntelligenceTest`, 1 in `McpModelTest`, 2 more in
  `TechnologyApiTest`)
- `./gradlew :backend:test -Pdb=postgres` and `-Pdb=mysql`: 231 tests each
- `npx vitest run`: 471 tests in 53 files (in this work package: `usage.test.ts`,
  `pages.test.tsx`, `intelligence.test.tsx`, `actions.test.ts`, and
  `model/TechnologyUsageSections.test.tsx`)
- `npx tsc -b`, `npx eslint src e2e`: clean
- `npx playwright test` against the packaged app: 22 tests, the 18 from before and 4 new

**The quality gate** (Sonar: at least 80% coverage on new code) failed on the first pushes
with 64.5%, for two reasons. The pull request conflicted with `master`, so CI had not run on
the WP2 commit at all; and the new pages had browser tests only, which Sonar does not see.
Since then: the pages are rendered in unit tests the way the repository's other tests do
(to HTML, with the data in the query cache, and with what a browser tab remembers preset);
what the forms and pages do on a click is in small functions of its own that are tested
directly (`bodyOf`, `addressWith`, `toggled`, `mergeOf`, `taken`, `madeMeanwhile`,
`whyNotCreated`, `radarConfig`; the merge dialog's preview is the component `MergeImpact`);
`TechnologyMigrationTest` is a Quarkus test, so that the coverage report sees the migration
it runs; and `frontend/src/vendor/**` is excluded from the analysis. Measured locally the
way Sonar counts (uncovered lines and branches of the lines added over `master`): 80.9%.
What is left uncovered is event handlers of the picker, the forms and the merge dialog. They
are exercised by the browser tests; unit tests of them need a DOM in the test run, which the
repository has not (no jsdom). Adding one is a decision for the owner.

| Acceptance criterion | Result | Evidence |
|---|---|---|
| Overview statistics reconcile to the catalogue; filters and drilldowns work | met | e2e 1 on the design's example: 18 / 16 / 1 / 1, "13 on elements · 14 on relationships"; a figure opens the catalogue filtered ("1 of 18 technologies shown"); an attention row opens the usage of JDBC |
| Radar ring and category mapping correct and stable; edits propagate; unclassified not plotted | met | `usage.test.ts` (ring and sector of each category, unclassified left out, same entries whatever the order); e2e 2 on the drawn radar (17 blips, LLM API has none; Kafka rests between the Assess and Hold circles bottom right, Kotlin inside the Adopt circle top left, Redis in Assess top right; after a save Kafka rests inside Adopt; classifying LLM API plots it; legend line by keyboard and blip by pointer both open the technology in the sheet; filters narrow the blips) |
| Usage matrix, list and co-occurrence come from actual owners, with navigation | met | `TechnologyIntelligenceTest` (owners report); `usage.test.ts` (matrix, groups, pairs); e2e 1 (8 containers, totals 11 then 12 with a ninth column, tick link, relationships under both systems, list line "3 of 3", Kotlin + Quarkus 2, navigation to Order Service in Model) |
| Merge atomic, keeps order and metadata policy, no dangling ids | met | `TechnologyIntelligenceTest`: preview equals effect; earliest position in three arrangements; rollback after the owners were already redirected (invalid field, and stale version); other workspace, target itself, duplicates and empty refused; no owner refers to a removed technology. e2e 3 on the design's merge variant: 3 / 2 / 1 / 3 / 2 |
| Catalogue, editor, Views and MCP regressions pass | met | all earlier suites; `McpTest` lists the 40 tools |
| UI verified against the images | met in part | the seven WP2 screens compared by eye with screenshots at 1536 pixels on the design's example (section 7 lists the differences) |
| No radar history, discovery, version tracking, end-of-support or policy | met | none built |

Not verified: dark mode by eye; a screen reader; browsers other than Chrome; screens
narrower than 1536 pixels for the new pages (the shell's drawers are WP1's and unchanged; the
matrix scrolls sideways); a radar with hundreds of technologies; MySQL and PostgreSQL through
the browser.

## 7. Deviations from the design

- **The radar is the Zalando Tech Radar, not the radar of the design's screen**, by the
  owner's decision: its look and layout, its legends in place of the numbered list, its
  footer about moved entries (every entry here is "no change": Ruedi records no movement).
- **The inspector on the radar page is a sheet over the radar**, not the right pane the
  design shows, so that the radar keeps the full width. The specification says "selection
  syncs with right inspector"; the form is the same.
- **Icons are initials or generic icons**, as in WP1: no brand logos are in the repository.
- **Merge starts from the technology that stays.** The design shows the dialog over the
  catalogue; here it opens from a technology's page with that technology as the target. The
  target cannot be changed in the dialog.
- **The merge dialog has a search and checkboxes for the sources**, and a checkbox for
  aliases. The design shows the sources already chosen and only a sentence about aliases.
- **The matrix's default columns are the most assigned ones among the rows**, so with the
  example it shows LLM API and Python where the design shows TypeScript and Spring Boot. The
  design's choice of eight is not derivable from the data.
- **The matrix has three more filters** (category, lifecycle, radar), which the
  specification asks for and the screen does not show; and no "group by" control: rows are
  grouped by system whenever no system is chosen.
- **Most used technologies** are ordered by uses, then by name; the design's order among
  equals differs.
- **The Usage tab has a Views column** and writes the position as "1 of 4".
- **The fourth radar sector is named "Integration & other"**, because it also holds Other
  and no category.
- **The overview's subtitle** does not name the workspace; the top bar does.
- **The inspector keeps WP1's "View assignments"** in the catalogue and in the radar's sheet, and
  gained a link to the technology's page. On the technology's page it has no Usage section.
- **No zoom on the radar.** The legend is the alternative for a crowded one. Zalando's
  radar can zoom to one quadrant; that is not wired up.
- **No virtualisation** in the matrix: the app's tables have none. It scrolls sideways.

## 8. Known limitations

- The owners report is the whole workspace in one answer, read with two queries per
  assignment table. Fine for hundreds of elements; page it when models reach many thousands.
- `technology_merge` over MCP can set category, lifecycle, radar and description of the
  target, not the other fields; REST takes all of them.
- The inspector's form does not reload itself after a merge that changed the target's
  metadata; a save then answers with the existing "changed elsewhere" notice.
- "No category" in the overview's legend is not a link: the catalogue has no filter for it.
- At 1536 pixels the radar is drawn at 0.76 of its size, so its legend text is about 8
  pixels high. Zalando sets it at 11 for a 1450 pixel page.
- The radar's ring colours are Zalando's in both light and dark mode, not the app's
  chip colours. Screenshots of both modes at 13 inch MacBook size: `10-radar-macbook13-*.png`.
- A blip's link has only its number as its name for a screen reader; the legend line with
  the same number has the technology's name.
- The radar uses fixed element ids (`bubble`, `rink`, `legendItem…`), so one radar per page.
- The matrix's column choice is kept for the browser tab and is not in the address.

## 9. Blockers and incidents

- No blockers.
- I reported the work as done after pushing without looking at the pull request's checks.
  The pull request conflicted with `master`, CI had not run, and the quality gate was red
  (section 6). Both were found only when the owner said so.
- Installing `jsdom` and Testing Library for interaction tests was refused by the session's
  permissions; nothing was installed.
- Renaming the head branch of PR #20 through the GitHub API closed that PR (GitHub treats
  the old head as deleted). I had not expected that. PR #21 replaces it; #20 can be
  reopened only if the branch gets its old name back.
- `npx prettier --check src e2e` reports 115 files that were not formatted before this work
  package; only the files of this work package were formatted.
- The MySQL and PostgreSQL test containers were started with
  `backend/scripts/test-databases.sh` and removed again.
- For the regenerated API types and the browser tests the packaged app ran on ports 18190
  and 18191 with scratch databases; it was stopped by its own pid.
