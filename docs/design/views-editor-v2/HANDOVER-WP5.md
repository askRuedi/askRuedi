# Handover WP5 — Creation, per-diagram transfer and the integrated review

**Status: complete. Initiative status: all five work packages complete; the deviations and
known limits are listed at the end.** Branch `feat/views-editor-v2`.

## What changed for the user

| Work item | Result | Where |
|---|---|---|
| WP5.1 Create view | "New view" (library) and "+" (list) open one dialog: the four C4 levels as a choice with a line on what each shows, Scope where the level has one (a software system, or a container for a component diagram), and the name, which follows level and scope until typed. "Create view" waits for a scope; Cancel changes nothing. Links from Model (`?new=<kind>&scope=<id>`) open it with level and scope set. Built in WP1, see that handover. | `CreateView.tsx` |
| WP5.2 Per-diagram transfer | "Import / export" in the head of the open view, in View and Edit mode: "Import into this diagram · Import JSON…" and "Export diagram · Export JSON / Export SVG / Export PNG". No other format, no workspace-wide action. | `Transfer.tsx` (`TransferMenu`) |
| WP5.3 Import | A dialog names the diagram it imports into and takes a `.json` file. "Before importing" then shows the file, which view it was exported from and what it would do: how many elements it places, how many it adds and takes off, how many relationships keep points and routing, and that name, description and the model stay. "Import" is off until a file that can be imported is chosen. A file that is not JSON, not an export, of another export version or of another kind of view is refused there with the reason. What the server refuses (an element the view cannot show, or that is not in the workspace) is shown in the dialog, which stays open; nothing is changed. Success closes it and says "Imported the layout from <file>". An import in View mode leaves the view in View mode; in Edit mode it is one undo step. | `Transfer.tsx` (`ImportDialog`), `viewFile.ts` (`planImport`), `ViewService.restore` |
| WP5.4 Export | JSON: the view's identity, every card with name and position, every line with points or routing of its own. SVG: a picture of its own, drawn from the view and the model with the routing the canvas uses: title and "[level: scope]", frames, cards with icon, name, technologies, description and type, lines with arrowheads and arcs, labels; system fonts, colours written as hex. PNG: that SVG at twice its size. The file is named after the view. Nothing of the editor is in a picture, and an export changes nothing. A note at the foot of the canvas says "Exported <file>"; a failure shows above the canvas. | `viewFile.ts`, `svg.ts`, `Canvas.tsx` (`exportAs`) |
| WP5.5 Integrated review | See below. | |

### The export file

```json
{ "format": "askruedi-view", "version": 1,
  "view": { "id": "…", "workspace": "acme", "kind": "container", "scope": "…", "name": "…", "description": "…" },
  "elements": [ { "element": "<id>", "name": "Web Shop", "x": 0, "y": 293 } ],
  "lines": [ { "relationship": "<id>", "source": "Shop API", "target": "Order Service",
               "sourceSide": "bottom", "sourceAt": 25, "targetSide": "top", "targetAt": 100, "routing": null } ] }
```

An import replaces the layout of the open view with the file's: exactly its cards at its
positions, its lines attached and routed as it says, every other line automatic. It goes by
ids, so the supported round trip is into the same view or another view of the same kind in
the same workspace. Names are for the reader. Over MCP the same is `view_get` and
`view_set_layout`.

## Acceptance criteria (WP5)

| Criterion | Result | Evidence |
|---|---|---|
| All four view types selectable; scope where applicable; cancel changes nothing | pass | `11-new.png`; browser: four levels, Scope shown for a component diagram and not for a landscape, four views before and after Cancel; `CreateView.test.tsx`; the e2e test creates a container diagram through the dialog |
| Each diagram exposes Import JSON and Export JSON/SVG/PNG, scoped, no extra formats | pass | `15-transfer.png`; menu items read back in the browser run: Import JSON…, Export JSON, Export SVG, Export PNG |
| Import: file selection, explicit confirmation, cancellation; clear failure feedback | pass | `16-import.png`, `wp5-import-review.png`, `wp5-import-invalid.png`; browser: confirm disabled without a file, Cancel changed nothing, three kinds of bad file refused with their reason, a server refusal shown with the dialog open and the view unchanged |
| Three exports in their format, clear feedback, no modification; pictures clean; JSON round trip keeps layout and attachments | pass | Browser: `online-shop-containers.json/.svg/.png` downloaded (PNG signature and size checked, 2×), the view byte-identical afterwards; the SVG has the title, 11 cards, the arcs, and no editor markup; after Arrange and a reset of the hand-set line, importing the JSON restored positions and `bottom 25 → top 100` exactly. `wp5-export.png` is the exported PNG. A second diagram exported its own content and refused the first one's file. |
| Prior criteria rechecked; 16 states, arc and connection-point details reviewed | pass | Table below |
| Final report with outcomes, screenshots, deviations and gaps | pass | This document and `HANDOVER-WP1.md` to `HANDOVER-WP4.md` |

## Integrated review

Run on the packaged application with a fresh Acme Corp showcase, Chrome 1536×960, light
theme (one dark-theme check: `19-dark.png`). Screenshots are in `assets/implementation/`;
`01`–`19` are the final state, `wp1-…` to `wp5-…` the evidence of each step.

| # | Reference state | Screenshot | Finding |
|---|---|---|---|
| 01 | Library | `01-library.png` | Matches: cards with picture, level and scope, "New view". Adds level chips; "Technologies" in the rail is the app's own. |
| 02 | Landscape | `02-landscape.png` | Same shell; opens read-only. |
| 03 | Context | `03-context.png` | Same shell; opens read-only. |
| 04 | View mode | `04-view.png` | Matches: head with breadcrumb, View/Edit, Import / export, settings, focus; Explore, Find element, Legend, Details, Read-only; legend on the canvas; zoom group; minimap. Lines are solid (see deviations). |
| 05 | Edit mode | `05-edit.png` | Matches: status, Done, undo/redo, Add element, Arrange, the two tools, the compact notice. |
| 06 | Selected element | `06-node.png` | Matches: selection bar (Components, Details, Remove from view, cross), panel with details, Open in Model, Open component diagram, Relationships in this view, Remove from view with its sentence. Adds "Edit in the model…". |
| 07 | Selected relationship | `07-edge.png` | Matches, with routing as five options instead of a select. No "Remove from view" for a relationship (see deviations). |
| 08 | Routing | `08-lines.png` | Matches: menu with the five choices, the current one marked, the fixed-appearance note; adds "Reset routing". |
| 09 | Add elements | `09-add.png` | Matches: search, eligible, already in this view; the suggested ones come first. |
| 10 | Settings | `10-settings.png` | Matches. |
| 11 | Create view | `11-new.png` | Matches. |
| 12 | Components | `12-components.png` | Same patterns at component level, nested frames included. |
| 13 | Focus | `13-focus.png` | Matches: only the view's name, its actions, the toolbar and the canvas; the same button leaves focus and the rail and list return. |
| 14 | History and feedback | `14-history.png` | Undo enabled and named, "Saved · 1 change" instead of "Unsaved changes" (see deviations). |
| 15 | Import / export | `15-transfer.png` | Matches. |
| 16 | Import dialog | `16-import.png` | Matches; names the diagram. |
| 17 | Connection points | `17-connection-points-edit.png`, `17-connection-points-view.png` | Sixteen rings on the card in Edit mode; none in View mode, the lines attached at separate points. |
| 18 | Arc jump | `18-arc-jump.png` | One line bridges the other with a small arc. |

Cross-WP workflows checked in one run each (script output in the session):

- **Mode safety at all four levels**: each opens with "Read-only"; a drag and Delete change nothing in View mode; the View-mode menus only lead elsewhere.
- **History across kinds of step**: move, add, remove, arrange, routing, moving an end, import while editing; undo and redo by button and keyboard; shortcuts ignored in fields and under dialogs.
- **Attachments**: both ends moved, kept through a card move, Arrange and a reload; markers gone in View mode; dropping an end on another card changes nothing; the model's relationship untouched.
- **Transfer**: all three exports, the round trip with a hand-set attachment, refusals, a second diagram.
- **Existing functions**: drawing a relationship by dragging between points (its Model form now opens beside the canvas for the description), Connect from the menu, copy reference, delete view from list and settings, Model ↔ Views links, technology labels on cards and lines, the health finding that leads to a view.

### Regressions found in the review and corrected

- "Open in Model" on an element opened it as a scope instead of selected where it sits; put back to the old address.
- A relationship just drawn needed two clicks to reach its description; Model's form now opens with it.
- The export cut lines and labels that ran outside the cards; its bounds now include them.
- Labels of short lines lost their place to longer ones and covered each other or a card; the shortest lines are now placed first, and where nothing is free the place that covers least is taken.
- After leaving focus or closing a panel the view was fitted to the old size; the fit now waits for the canvas to be measured.
- Four browser tests drove the old interface; `views.spec.ts` was rewritten for the new flow (create dialog, View-mode safety, edit, undo/redo, sixteen points, routing, exports, import with cancel, refusal and round trip), and `model-health`, `technology` and `model-editor` were adapted.

## Verification performed (final state)

- Frontend unit tests: `npx vitest run`, 64 files, 558 tests pass. `npx tsc --noEmit`, `npx eslint src e2e`: clean. Prettier was run on the files of this initiative only; the repository as a whole is not Prettier-clean and was left as it is.
- Backend: `./gradlew :backend:test`, all 280 tests pass on SQLite, on PostgreSQL 16 and on MySQL 8.4 (`-Pdb=postgres`, `-Pdb=mysql`), with the new migration `V202612111100__views_attachment_points`.
- Browser tests on the packaged application: `npx playwright test`, 26 pass.
- Scripted browser runs for WP2, WP3, WP4 (two) and WP5, and the final screenshot run.

## Deviations from the design package

1. **Lines are solid, not dashed.** `design/DESIGN.md` fixes the relationship line; the specification asks to preserve existing conventions and ranks itself above the mockups' sample routes.
2. **"Saved · N changes" instead of "Unsaved changes".** Every change is stored when it is made; there is no unsaved state. Done ends editing.
3. **No "Remove from view" for a relationship.** A view does not store which relationships it shows (ground rule). Deleting the relationship from the model is offered, named as that.
4. **Library**: ordered by level with level chips rather than headed groups.
5. **Arrange** no longer asks for confirmation: it is one undo step.
6. **Create dialog** was built in WP1 instead of WP5, to keep creating all four kinds possible once the right pane was gone.
7. **The model form** of a selection is behind "Edit in the model…" in Edit mode instead of always open.

## Known limits

- **SVG and PNG export exist only in the browser**, where they are drawn; over MCP an agent gets the layout (`view_get`) and sets it (`view_set_layout`), not a picture.
- **Import goes by ids**: a file from another workspace is refused by the server, naming the elements it does not know. Relationships the model no longer has are skipped silently.
- **Undoing an added suggestion** does not bring the suggestion back (WP3).
- **Label places are estimated** from the text's length; in a very dense spot a label can still touch a card or another label. The exported picture measures its text and can differ by a few pixels from the canvas.
- **The exported picture has no legend**; it has the view's title and level.
- **Moving an end needs a pointer.** There is no keyboard way to choose a connection point in the app; `view_set_attachment` does it over MCP.
- **Lines for several relationships** have no points or routing of their own.
- **The other backend tests on PostgreSQL and MySQL** were run in full in the last pass before the pull request, as was `tsc -b`, `eslint .` and the production build.
- **The README's Views screenshot** still shows the editor before this work; `master` refreshed it for the new showcase while this branch was open, and it was left as `master` has it.
- **The first push failed CI**: `master` had gained a caller of a `ViewService.attach` overload this branch removed. The branch was rebased, the caller moved to `LineLayout`, and every suite run again on the result.
- **Narrow screens** were not part of this review; the frame's drawers are unchanged and the panels are fixed at 320 px.
- The WP1–WP4 handovers describe the state at their commit; test counts there are of that commit.

## Overall

The Views editor now opens as a library, shows a diagram on the whole width in View mode,
is edited in an explicit mode with undo and redo, keeps details, adding and settings in
panels and dialogs that open when asked for, draws every line in one fixed C4 look with
arcs at crossings and sixteen connection points per card, and moves a diagram in and out as
JSON, SVG and PNG. No acceptance criterion is open; the deviations above are deliberate and
the limits are recorded.
