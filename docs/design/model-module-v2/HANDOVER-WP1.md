# Handover — WP1 Model editor

Base: branch `views` at `d127129` (the worktree branch was fast-forwarded to it, because
the Views module lives there and not yet on `master`). The work is **not committed**; it is
in the working tree of `worktree-bridge-cse_01CcFVDMCMByuiY9h9iYC2hJ`.

WP1 is a frontend change. The backend, the database schema, REST and MCP are untouched:
every rule WP1 asks for was already enforced in the services, and the UI now shows it.

## 1. What is implemented

**Explorer (left).** The containment tree, as before, with:

- An element row sets the *scope* (`?scope=<id>`). The scope and the inspected element are
  marked differently: scope `aria-current="page"` on a muted row, inspected
  `aria-current="true"` on an accent-tinted row.
- Rows above what the address points at unfold, and the row is scrolled into view. Folding
  and the filter survive a data refresh.
- Keyboard: Up/Down move between rows, Right/Left unfold/fold, Home/End jump.
- The workspace's groups are listed in the Groups section. A system's or container's
  groups are folder rows inside it that hold their members and fold. This is an interim
  state, not a decision: see section 9.
- A menu per row (the `⋯` button, or a right click): Open, Add …, Move…, Open in Views,
  Copy a reference, Delete. The `+`, copy and delete buttons on hover stay.
- A `+` beside the filter adds where one stands: inside the scope, or at the top of the
  model when the scope can hold nothing.
- When the filter matches nothing at all: a message with "Clear the filter".

**Workspace (middle).** Without a scope: the existing cards of people and systems (now
`Landing`), each opening its scope. With a scope:

- Header: breadcrumb (section / ancestors / name), icon in the element's C4 colours, name,
  "kind · type · internal/external", description, "Open in Views".
- Tabs, only those that apply, in this order: **Overview**, **Elements (n)** for kinds
  that can hold something, **Relationships (n)**, **Views** (contributed by the Views
  module, not for deployment elements). Overview is the default. An address that selects
  something without naming a tab shows the tab that lists it: Elements for an element
  (as "Open in Model" from Views arrives), Relationships for a relationship.
- Elements: direct children only; search, filter by type, sort by name and technology,
  Links = relationships at the element; a click inspects, a double click or the row's Open
  button opens; empty state with the create action; "n containers · 1 selected".
- Relationships: those at the scope itself; "Include descendants" adds those of everything
  inside, each once, with an *Internal* direction. Search over both ends, description and
  technology; filters by direction and technology; the scope is stated above the table. An
  end that shares its name with another element shows where it sits. A click inspects the
  relationship. "Add relationship" starts at the scope.
- Views: "Scoped to X" and "Other views containing X" from the persisted scope and
  membership (`GET /views?element=`), each view once; search and filter by kind; Open leads
  to the Views module with the element selected (not when it is the view's frame); "Create
  view" starts the existing form with the scope filled in, for the kinds that can be about
  the element; a scoped view says how many elements that fit are not on it, from the view's
  own `pending.add`.
- Overview: figures (direct children per kind, relationships, scoped and containing views),
  properties, "Edit in details" (puts the cursor in Name), and a container breakdown by
  container type with "Not specified" as its own row.

**Inspector (right).** The existing forms, plus:

- It shows the scope until a row is picked; picking keeps scope and tab.
- Unsaved changes are protected everywhere a form is shown (Model and Views): any change of
  address asks "Discard unsaved changes?"; closing the tab asks through the browser.
- Parent: once another parent is chosen, the hint says what the move takes along and what
  the element's views do.
- Relationship form: searchable pickers for both ends (by kind, full path), "Reverse
  direction" where the rules allow it, links to both endpoints.
- Element form: an "Inside (n)" list of direct children.
- Delete confirmation: additionally says how many other views lose the deleted elements.

**Shell.** On screens narrower than 768 px the explorer and the details are drawers.

## 2. Architectural decisions

- **One model.** Everything reads `useModelData` (`GET /model`); tabs, figures and counts
  are pure functions of it (`scope.ts`). No second store, no stored analytics.
- **Scope and selection live in the address**, like every selection before:
  `?scope=<id>&tab=<tab>` plus the existing `&element=`, `&relationship=`, `&group=`,
  `&environment=`, `&new=…`. An address without `scope` still works (links from Views, the
  search, old bookmarks): an element is shown inside its parent, a relationship at its
  source, a new thing where it will go (`scopeOf`).
- **Model does not import Views.** `DetailSection` got a `place`
  (`details | tab | metrics | actions | move`); Views contributes its tab, heading action,
  figures and move note through it. A later module adds its own the same way.
- **Unsaved protection needs a data router**, so `main.tsx` now uses
  `createBrowserRouter` with one splat route around the unchanged `<App>`.
- **Integrity stays in the services.** The UI only narrows what it offers
  (`parentChoices`, `targetChoices`); a refused save shows the server's message at its field.

## 3. Files

New:

| File | What |
|---|---|
| `frontend/src/app/unsaved.tsx` | `useUnsaved`, `leaving`, `discardUnsaved`, `UnsavedGuard` |
| `frontend/src/modules/model/scope.ts` | pure helpers for a scope |
| `frontend/src/modules/model/ScopeWorkspace.tsx` | header, tabs, panels |
| `frontend/src/modules/model/ElementTable.tsx` | reusable element table |
| `frontend/src/modules/model/RelationshipTable.tsx` | reusable relationship table |
| `frontend/src/modules/model/OverviewTab.tsx` | overview, `Metric`, `propertiesOf` |
| `frontend/src/modules/model/ElementPicker.tsx` | searchable element chooser |
| `frontend/src/modules/views/ScopeViews.tsx` | what Views adds to an element's scope |
| `frontend/src/modules/views/ofElement.ts` | pure helpers for the views of an element |
| tests | `scope.test.ts`, `ScopeWorkspace.test.tsx`, `ofElement.test.ts`, `e2e/model-editor.spec.ts` |

Changed: `main.tsx`; `shell/module.ts`, `DetailSections.tsx`, `WorkspaceShell.tsx`;
model `useModel.ts`, `panes.tsx`, `tree.ts`, `ModelTree.tsx`, `deletion.ts`, `choices.ts`,
`links.tsx`, `DetailsForm.tsx`, `ElementForm.tsx`, `RelationshipForm.tsx`, `GroupForm.tsx`,
`EnvironmentForm.tsx`; views `index.ts`, `DeletionNote.tsx`; the tests of those; e2e
`full-model.spec.ts` and `admin-to-inspector.spec.ts`. Renamed: `Overview.tsx` →
`Landing.tsx` (the root landing), with its test.

## 4. What WP2 and WP3 can reuse

- **Tables.** `ElementTable` and `RelationshipTable` take the rows they show, not a scope.
  For "All elements": `<ElementTable elements={model.elements} showParent … />`. For "All
  relationships": `rows = model.relationships.map((relationship) => ({ relationship,
  direction }))`; endpoint filters are WP2's to add. Both take `inspectHref`, and the
  element table `openHref`, so the host decides the addresses.
- **Scope versus selection.** `useModel(workspace)` returns `scope` (root / element /
  missing), `selection` (what the address selects), `inspected` (selection, or the scope),
  `tab`, `here(selected)`, `select`, `clear`, `open(scopeId)`. `scopeHref(scope, tab,
  selected)` writes any address.
- **Root extension point.** `ModelMain` in `panes.tsx` renders `Landing` when the scope is
  the root. WP2's inventories and WP3's health go there, chosen by a root-level `tab` (or a
  parameter of their own), and their shortcuts go above the sections in `ModelList`. The
  inspector needs no change: it follows `?element=` / `?relationship=`.
- **Endpoint selector.** `ElementPicker` (`labels` from `labelsOf(model)`, `candidates`,
  `value`, `onChange`, plus the props a `Field` hands its control).
- **Inspectors and mutations.** `ElementForm`, `RelationshipForm`, `GroupForm`,
  `EnvironmentForm` unchanged in contract. `useElementMutations` /
  `useRelationshipMutations` invalidate `["workspaces", ws, "model"]`; Views follows the
  model through `useFollowModel` and its own keys under `["workspaces", ws, "views"]`.
- **Validation for WP3.** The server answers a refused write with a problem body
  (`code`, `errors[{field,message}]`, `current` on `stale_version`); `problemOf` sorts it.
  A view reports what fits, what no longer fits and conflicts in `ViewDetail.pending`.
  There is no endpoint that lists findings across a workspace.
- **Contributions.** `sectionsFor(modules, subject, place)` and `<Contributed place=…>`.

## 5. Tests and acceptance

Executed, all passing:

- `npx vitest run` — 318 tests in 40 files
- `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint src e2e` — clean
- `./gradlew :backend:test` (Java 25, SQLite) — 189 tests
- `npx playwright test` against the packaged app — 7 tests (3 existing specs, 4 new)

Commands: `cd frontend && npm ci && npx vitest run`; for the browser tests
`JAVA_HOME=~/.sdkman/candidates/java/25.0.2-open ./gradlew :backend:build -x test`, then
`cd frontend && npx playwright test`.

| Acceptance criterion | Result | Evidence |
|---|---|---|
| Real persisted data, no example values | met | all figures derive from `GET /model` and `GET /views` |
| Tree: containment, fold, filter with ancestors, keyboard | met | `tree.test.ts`, `ModelTree.test.tsx`, e2e 3 |
| Direct children; row selection keeps scope | met | `ScopeWorkspace.test.tsx`, e2e 1 |
| Create, edit, move, delete persist; invalid fails visibly | met | e2e 1 and 3 (refused move leaves the parent unchanged) |
| Unsaved changes protected; failed saves keep input | met | e2e 1 and 2 |
| Relationship create, edit, delete, filter; both ends | met | e2e 2 |
| Delete confirmation reflects backend impact | met | e2e 3, `ofElement.test.ts`; Remove from view unchanged (`views.spec.ts`) |
| Model ↔ Views focus; missing ids | met | e2e 3 |
| Edit updates views, positions kept | met | e2e 1 compares the view's cards before and after |
| Views, MCP and workspace boundaries still work | met | existing specs and backend suite unchanged and green |
| Loading, empty, error, narrow states; no unnamed icon buttons | met | e2e 4; every icon-only control has an `aria-label` |
| Relationships tab: direct/descendants, no duplicates | met | `scope.test.ts`, e2e 2 |
| Views tab: scoped vs containing, once each, empty state | met | `ofElement.test.ts`, e2e 3 |
| Overview: live counts; tab changes keep scope | met | `ScopeWorkspace.test.tsx`, e2e 1 |
| Automated tests | met | above |
| WP2 can reuse | met | section 4 |

The UI was compared with the mockups in a browser on the showcase workspace (editor,
relationships, views, overview, row menu, narrow layout).

Not verified: MySQL and PostgreSQL (no backend change); browsers other than Chrome; a
screen reader.

## 6. Deviations from the specification

- **"Internal systems"** stays the section name (mockup: "Software systems"), as the rest
  of the app and the new-element titles use it.
- **Tab and action colour** is the app's primary green, not the mockup's blue: the spec
  asks for existing tokens.
- **No thumbnails** in the Views tab; a view-kind icon instead (allowed by the spec).
- **Breakdown** groups by the actual container type, not by the mockup's invented
  categories (Applications, Datastores, …).
- **No "duplicate"** in the row menu: its semantics are not defined.
- **No "View all n relationships"** link in the inspector: its lists are already complete.
- **No derived relationships** in Model: the model has none; Views derives lines per view.
- **Relationships tab count** in the tab label is always the direct count, also while
  "Include descendants" is on.
- **Tab order and default** follow a later decision, not the mockup: Overview is first
  and the default; the mockup has Elements first and Overview last.

## 7. Known limitations

- On a narrow screen, closing the Details drawer drops unsaved edits without asking (the
  drawer's content unmounts); a change of address still asks.
- The delete confirmation asks the server once per deleted element for its views. Fine for
  usual subtrees; a system with hundreds of descendants would send hundreds of requests.
- The table header is not sticky (the toolbar is); no pagination or virtualisation.
- Search, filters and sorting of a tab are kept while the scope stays, not in the address,
  so a reload resets them.
- There is no route error boundary: a rendering error shows React Router's default page.
- External changes (MCP) appear on the next refetch (window focus, or 5 s staleness on
  navigation), not live. A save over a changed record is refused with the existing
  "Changed elsewhere" notice.
- With four actions on a hovered tree row, long names are cut shorter while hovering.

## 8. For WP2 and WP3

- Do not add a second source for elements or relationships; extend `scope.ts`.
- `?scope` absent means root. Choose root-level parameters that do not collide with
  `scope`, `tab`, `element`, `relationship`, `group`, `environment`, `new`, `parent`,
  `source`, `external`, `mcp`, `settings`.
- A global list should link rows with `scopeHref(null, <tab>, { element: id })`-style
  addresses of its own, so the inspector opens without leaving the list; note that today an
  address with `element` and no `scope` moves the scope to the element's parent
  (`scopeOf`). WP2 must make a root tab win over that derivation.
- `full-model.spec.ts` relies on the tree's labels ("Add to X", "Delete X", "Fold X").
- Groups are an open topic (section 9). Do not settle it in passing in WP2 or WP3.

## 9. Open topic: groups and how they are managed

Not solved. Both states tried in WP1 were rejected by the product owner. For now the tree
is back at the first one for element-level groups (folder rows inside their parent), with
the workspace's groups alone in the Groups section; the next session must not treat that
as agreed.

**What the model holds.** A group belongs either to the workspace (`parent = null`; its
members are people and software systems) or to one element (`parent = <system|container>`;
its members are that element's containers or components). Membership is the `group` field
of the member. So groups exist on three levels: workspace, per system, per container.

**Tried and rejected.**

1. *Groups as folder rows inside their parent in the tree* (the state before WP1 for
   element-level groups). Rejected: a group reads as a containment level, which C4 does not
   have; and applied to workspace groups it would repeat one group in every section its
   members stand in (a group of two people, three internal systems and one external system
   would appear three times).
2. *Every group listed once, flat, in the Groups section, with its owner as a label* (the
   state WP1 ended in). Rejected as equally bad: groups of different levels are mixed in one
   list, the list grows with every system and container, and a group is shown far from the
   elements it is about.

**What is needed before building again.** A decision on where groups of each level are
created, renamed, deleted and assigned, and where they are shown. Options to weigh, none
chosen:

- Manage a group where its level lives: workspace groups at the root of Model, an
  element's groups inside that element's scope (a section of its Overview or Elements tab),
  and no Groups section in the tree at all.
- Show membership as an attribute, not a structure: a Group column, and grouping or
  filtering by it, in the Elements table; nothing in the tree.
- Keep one place for all groups, but structured by owner rather than flat.

**What works meanwhile.** Creating a group (`+` in Groups, or "Group" in an element's add
menu), renaming and deleting it in the details, assigning it with the Group field of a
member, and the members listed in the group's details. REST and MCP are unchanged.
