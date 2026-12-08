# Handover — WP2 Model explorer

Branch `feat/model-explorer`, off `master` at `6929c71` (WP1 and its handover). Commits:
`3a0cb06` the specification, `87e904c` the implementation, this document, and two commits
that put the deployment into All elements and into its "Add element". Committed
locally, **not pushed**.

WP2 is a frontend change. The backend, the database schema, REST and MCP are untouched:
both lists read the one model WP1 already loads, and every write goes through WP1's forms.

## 1. What is implemented

**Explorer (left).** A "Model explorer" block above the tree with two shortcuts, **All
elements** and **All relationships**. The open one is marked `aria-current="page"`. There
is no Model health shortcut: that is WP3. The tree below is unchanged and still sets a
scope from wherever one is.

**All elements** (`?all=elements`). A page of its own: breadcrumb "Model / All elements",
heading, no tabs.

- Rows: every element of the workspace: people, software systems, containers and
  components, and the deployment (nodes, infrastructure nodes, instances).
- Columns: Name, C4 kind (with a container's type on a second line, so kind and subtype
  stay apart), Parent as a full path ("Online Shop / Order Service"), Technology,
  External (Internal / External / —), Open. A deployment node at the top of its environment has the
  environment as where it sits.
- Search over name, description, technology, kind, type and the parent path.
- Filters: kind, parent (searchable picker, full paths), internal or external, technology.
  They combine; "Clear filters" resets them; the line below the table says
  "2 of 7 elements · 1 selected".
- Sort by Name, C4 kind, Parent, Technology: ascending, descending, model order.
- A click inspects the row in the details pane and the list stays
  (`?all=elements&element=<id>`). A double click, the row's Open button, or "Open <name>"
  in the details opens the element's own scope.
- "Add element" offers every kind: person, internal system, external system, container,
  component and, where the workspace has a deployment environment, the four deployment
  kinds. It starts WP1's element form in place. A container or component cannot be saved
  without a parent. A deployment element started here has an **Environment** field: it
  cannot be saved without one, and Parent then offers the nodes of that environment.

**All relationships**. The open one is marked `aria-current="page"`. There
is no Model health shortcut: that is WP3. The tree below is unchanged and still sets a
scope from wherever one is.

**All elements** (`?all=elements`). A page of its own: breadcrumb "Model / All elements",
heading, no tabs.

- Rows: every element of the workspace: people, software systems, containers and
  components, and the deployment (nodes, infrastructure nodes, instances).
- Columns: Name, C4 kind (with a container's type on a second line, so kind and subtype
  stay apart), Parent as a full path ("Online Shop / Order Service"), Technology,
  External (Internal / External / —), Open. A deployment node at the top of its environment has the
  environment as where it sits.
- Search over name, description, technology, kind, type and the parent path.
- Filters: kind, parent (searchable picker, full paths), internal or external, technology.
  They combine; "Clear filters" resets them; the line below the table says
  "2 of 7 elements · 1 selected".
- Sort by Name, C4 kind, Parent, Technology: ascending, descending, model order.
- A click inspects the row in the details pane and the list stays
  (`?all=elements&element=<id>`). A double click, the row's Open button, or "Open <name>"
  in the details opens the element's own scope.
- "Add element" offers person, internal system, external system, container, component and
  starts WP1's element form in place. A container or component cannot be saved without a
  parent; the form offers only parents of the right kind.

**All relationships** (`?all=relationships`). Same shape.

- Rows: every relationship of the workspace once, also those between systems and those
  of a deployment.
- Filters: source and target (searchable pickers, full paths) instead of a direction, and
  technology. An element stands for itself and everything inside it: source "Online Shop"
  finds what starts at any of its containers and components. The pickers offer the
  elements that are an end of some relationship, and what those sit inside.
- Search over both ends (by full path), description and technology. Sort by Source,
  Target, Description, Technology.
- A click opens WP1's relationship form (`?all=relationships&relationship=<id>`); its
  Endpoints links open either end's scope.
- "Add relationship" starts with no source.
- The line above the table says "Workspace-wide · explicit relationships". The model holds
  no derived relationships (Views derives lines per view), so there is no filter for them.

**Shared behaviour**, all inherited from WP1 rather than rebuilt: unsaved-change
protection, refused saves shown at their field, delete confirmation with its impact, the
missing-selection notice, drawers on narrow screens, refresh after a mutation.

**Also improved in WP1's tabs**, as a consequence of sharing the tables: the Relationships
tab sorts by its columns, and both tabs have "Clear filters".

## 2. Architectural decisions

- **A list is a place at the root, named by `all`.** `inventoryOf(search)` reads it;
  `scopeOf` returns the root while it is set, so a selection no longer moves the scope to
  where the element sits (the point WP1's handover raised). An address that also names a
  `scope` is about that scope. `useModel` returns `inventory`, and `here()` writes
  selections into the list's address, so every existing form callback (`select`, `clear`,
  `onCreated`, `onDeleted`) stays in the list without knowing about it.
- **No second table.** `ElementTable` got `inventory`, `RelationshipTable` got `ends`.
  The filter state of each is one object (`ElementFilter`, `RelationshipFilter`) and the
  filtering stays pure in `scope.ts`.
- **The mode of a table is said by its host, not read from its rows.** A first version
  inferred "no scope" from rows without a direction; a scope without relationships then
  showed source and target filters. The browser test caught it; `ends` is explicit now and
  `ScopeWorkspace.test.tsx` holds the case.
- **Filters outlast a visit through `sessionStorage`** (`useKept`, key
  `ruedi:<workspace>:all-<inventory>`), not through the address: the address keeps WP1's
  parameters only. Scoped tabs pass no key and behave as before.
- **No derived or invented data.** Counts, paths and filter options come from the model.

## 3. Files

New:

| File | What |
|---|---|
| `frontend/src/modules/model/Inventory.tsx` | `InventoryWorkspace`, `INVENTORIES` |
| `frontend/src/modules/model/SortableHead.tsx` | column head that sorts, for both tables |
| `frontend/src/app/kept.ts` | `useKept`: state kept per browser tab under a key |
| tests | `Inventory.test.tsx`, `e2e/model-explorer.spec.ts` |

Changed:

| File | What |
|---|---|
| `useModel.ts` | `Inventory`, `inventoryOf`, `inventoryHref`; `scopeOf` and `here` honour it |
| `scope.ts` | `elementRows` and `relationshipRows` take a filter object and a sort; `allRelationships`; `RelationshipRow.direction` optional |
| `ElementTable.tsx` | `inventory`, `stateKey`; `showParent` is gone (nothing used it) |
| `RelationshipTable.tsx` | `ends`, `stateKey`, sorting |
| `ElementForm.tsx` | an Environment field for a new deployment element without one |
| `ElementPicker.tsx` | `placeholder`, `clearLabel`, `aria-label`: usable as a filter |
| `ScopeWorkspace.tsx` | `Add` exported, with a `label` for its menu button |
| `panes.tsx` | shortcuts in `ModelList`; `ModelMain` renders a list; "Open <name>" in the details while in a list; `Endpoints` became `OpenLinks` |
| tests | `scope.test.ts`, `useModel.test.ts`, `ScopeWorkspace.test.tsx` |

## 4. Reusable components and interfaces

- `inventoryHref(inventory, selected?)` / `inventoryOf(search)` — the address of a list.
  WP3 can add `"health"` to `Inventory` and an entry to `INVENTORIES` (id, title, about,
  icon): the shortcut, the marking and the root-wins rule then come for free;
  `InventoryWorkspace` needs a branch for its content.
- `ElementTable` — `inventory` for a list across kinds and parents; `stateKey` to keep
  search, filters and order.
- `RelationshipTable` — `ends` for a list about no scope; rows without `direction`.
- `elementRows(elements, filter, sort, parentPathOf?)`,
  `relationshipRows(model, rows, pathOf, filter, sort?)`, `NO_ELEMENT_FILTER`,
  `NO_RELATIONSHIP_FILTER`, `allRelationships(model)`.
- `SortableHead<K>` — `column`, `label`, `sort`, `onSort`.
- `ElementPicker` with `clearLabel` — a searchable element filter with an "any" entry.
- `useKept(key, initial)` — for any list that should remember its controls.
- `Add` — one thing is a button, several a menu named by `label`.

## 5. Tests and acceptance

Executed on this branch, all passing:

- `npx vitest run` — 347 tests in 41 files (29 new)
- `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint src e2e` — clean
- `./gradlew :backend:test` (Java 25, SQLite) — 189 tests, 0 failures
- `npx playwright test` against the packaged app — 11 tests: the 7 of WP1 and before,
  unchanged, and 4 new in `model-explorer.spec.ts`

Commands as in WP1's handover.

| Acceptance criterion | Result | Evidence |
|---|---|---|
| All elements has every C4 kind; combined filters, paths and counts reflect the data | met | `scope.test.ts`, `Inventory.test.tsx`, e2e 1 |
| Row selection keeps the list; Open drills in; creation needs a kind and a parent | met | e2e 1 (Save disabled without a parent; URL and heading checked) |
| All relationships has cross-system edges once; end and technology filters combine; a row opens the one form | met | `scope.test.ts`, e2e 2 (row count against REST) |
| No contextual tabs; back and selection restoration | met | e2e 1 and 2 (`goBack`, reload), `useModel.test.ts` |
| Structural integrity without Model health | met | e2e 1 (taken name refused), e2e 2 (duplicate relationship refused), both by the server |
| Contextual tabs and Views still work; shared components reused | met | WP1's specs and `views.spec.ts` green; e2e 3 checks the scoped filters beside a list |
| Empty, missing, error states; keyboard; another workspace | met | e2e 3; `Inventory.test.tsx` |

Both pages were compared with `model-all-elements.png` and `model-all-relationships.png`
in Chrome on the showcase workspace at 1536 px, and at 600 px; no console errors.

Not verified: MySQL and PostgreSQL (no backend change); browsers other than Chrome; a
screen reader; the loading and load-error text of a list (two lines, not exercised by a
test).

## 6. Deviations from the specification

- **Counts stand below the table**, as in WP1's tables, not above it as in the mockup
  ("All C4 kinds · 24 elements").
- **Shortcuts carry an icon**, not the mockup's coloured square: the square is the
  element colour in this app.
- **The toolbar wraps to two rows** at 1536 px: it has the two filters the mockup shows
  plus the two the text asks for (external, technology).
- **All elements means all elements**, the deployment included, although the text of 11.1
  names four kinds; a first version left the deployment out, which was a bug.
- **The element form got an Environment field** for a new deployment element whose
  environment the address does not say. This is the one change to a WP1 form; started
  from the tree, where the environment is known, the form is as before.
- **A source or target filter includes what is inside the chosen element.** Exact matching
  would make a system-level filter miss every container-level edge.
- **No provenance column and no derived filter**: the model has neither. The line above
  the table says the relationships are explicit.
- **No "Open in Views" link of its own in the details**: the Views section WP1 contributes
  there is unchanged.
- **Filters are restored from `sessionStorage`, not the address**, so they also come back
  when the list is reached through its shortcut, and a copied link does not carry them.
- **No Links column in All elements**: it did not fit beside explorer and inspector. The
  scoped Elements tab keeps it.
- **Search is local to the list.** The header search is unchanged and still leads to the
  element's scope.
- **No bulk editing**, as the specification allows.

## 7. Known limitations

- WP1's still apply: no sticky table header, no pagination or virtualisation, no live
  update on external (MCP) changes, narrow-screen drawer drops unsaved edits on close.
- A source or target filter that names an element deleted since is dropped silently.
- With a relationship inspected in All elements (reached through the element's
  relationship list in the details), no row of the element table is marked.
- The tree's own `+` and its rows lead out of a list, to the scope they belong to.
- `useKept` merges a stored state over the initial one without checking its shape; a
  later change of a filter's type needs a new key.

## 8. For WP3

- **Routes.** `?all=elements`, `?all=relationships`; with `&element=<id>`,
  `&relationship=<id>`, `&new=<kind>` (+ WP1's `parent`, `external`, `group`), or
  `&new=relationship`. `all` is ignored when `scope` is present. Taken root parameters are
  now WP1's list plus `all`.
- **Navigation to an entity.** Inspect in place: `inventoryHref(list, { element: id })`.
  Open its scope: `scopeHref(id)`, or `scopeHref(id, tab, selected)` for a tab. A finding
  about a relationship can link to `inventoryHref("relationships", { relationship: id })`.
- **Filters are not addressable.** A health finding that wants to open a filtered list
  ("elements without technology") cannot do it by link today. Either add parameters that
  seed `useKept`'s state, or show the finding's own rows with `ElementTable`.
- **Query invalidation** is WP1's: mutations invalidate `["workspaces", ws, "model"]`;
  the lists are pure functions of that query and need nothing more.
- **Validation gaps.** There is still no endpoint that lists findings across a workspace.
  Integrity rules live in the services and surface only when a write is refused. What the
  lists make visible without one: elements with no technology or description, and (in the
  scoped tab's Links column) elements with no relationships. Nothing here stores or
  computes findings.
- **Groups** remain the open topic of WP1's section 9; WP2 did not touch them. All
  elements has no Group column or filter for that reason.
