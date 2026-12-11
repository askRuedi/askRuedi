# Handover WP4 — Relationship routing, arc jumps and connection points

**Status: complete.** Builds on WP1–WP3.

## Draw.io references consulted (11 December 2026)

- `Shapes.js`, `mxRectangleShape.prototype.constraints`, read from the raw file on the `dev` branch: sixteen points, (0,0) (0.25,0) (0.5,0) (0.75,0) (1,0), (0,0.25) (0,0.5) (0,0.75), (1,0.25) (1,0.5) (1,0.75), (0,1) (0.25,1) (0.5,1) (0.75,1) (1,1). Label, image and swimlane shapes reuse them. Rounded shapes put a corner point "on the middle of the curve that replaces the corner" (`createCornerConstraint`).
- "Fixed vs floating connectors": a fixed end is dropped on a connection point, which is highlighted while the end is over it, and stays at that point when the shape moves.
- "Connection points": shown when the pointer is over a shape; can be hidden.

Every node in Ruedi's views is one shape, the card, a rectangle with corners rounded by 6 px. So the rectangle's distribution is the only one that applies; frames are not connectable. No draw.io code or dependency was taken over.

## What changed for the user

| Work item | Result | Where |
|---|---|---|
| WP4.1 Fixed appearance | One look for every line: solid stroke in the C4 line colour, closed arrowhead, label box; a derived line thinner, a selected one stronger. No setting for it anywhere, and none for the arcs. | `RelationshipLine.tsx` |
| WP4.2 Local routing | For the selected relationship, in Edit mode only: "Routing" on the selection bar (a menu) and "Routing · this view only" in the details panel, each with C4 default, Rounded orthogonal, Orthogonal, Straight, Curved, the current one marked. "Reset routing" says what it does: "Back to the C4 default route and automatic connection points." Stored per view and relationship. | `Routing.tsx`, `routes.ts` (`routeBetween`), backend `Routing`, `views_view_relationship.routing` |
| WP4.3 Arc jumps | Where two lines cross, one of them bridges the other with a small arc (radius 5): the line running across jumps the one running up and down; between two that run alike, the later one. No arc within 14 px of an end of either line, none where lines only touch, share a point or lie on each other, none that would run into a corner or the arc before it. Always on; curved and straight lines included. | `routes.ts` (`jumpsOf`, `pathOf`) |
| WP4.4 Legibility | Lines that leave one side of a card no longer share its middle: each gets its own point, in the order of where they lead, so they fan out without crossing. A label is put where it covers no card, no crossing and no other label, as near the middle of its line as that allows. All of it follows the cards live while they are dragged. | `graph.ts` (`pointsOf`), `anchors.ts` (`spread`), `routes.ts` (`drawLines`) |
| WP4.5 Integration | Routing and reset are undo steps ("Change routing", "Reset routing") and count in the status; nothing of it is offered in View mode. | `Canvas.tsx` |
| WP4.6 Connection points | A card has sixteen points: the four corners and 25 %, 50 %, 75 % of every side. A corner point lies on the rounded outline (1.76 px in from the box's corner), and a line leaves it by whichever of its two sides faces where it is going. In Edit mode the points show as small rings on the card under the pointer or selected, and on every card while an end is dragged; the point an end would snap to is filled and larger. Either end of a selected line can be dragged to another point of the same card; dropped elsewhere, nothing changes. A point set by hand is stored (side and percent) and stays through moving, arranging and reopening; the other lines keep clear of it. Moving an end is an undo step. | `anchors.ts`, `ElementCard.tsx`, `useConnect.ts`, `index.css`, backend `source_at`/`target_at` |

Over MCP the same is `view_set_attachment` (now with `sourceAt`, `targetAt`, `routing`) and `view_set_layout`; `view_get` prints `[sides bottom@25→top@100]` and `[routing straight]`.

## Acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| C4 default appearance preserved; no global line-style or jump setting | pass | No such control exists; `wp4-view-clean.png` |
| Crossings use an arc by default without misleading junctions | pass | `wp4-arc-fit.png`, `wp4-arc-zoomed.png` (fitted and zoomed in); unit tests for shared ends, touching and overlapping lines |
| Routing choices and reset only for the selected relationship in Edit mode; others not restyled | pass | Browser run: each choice changed exactly one path and was stored; `wp4-routing-menu.png`, `wp4-edge-details.png`, `wp4-curved.png` |
| Labels and arrowheads legible in representative layouts | pass, with a limit | The showcase's container diagram no longer has overlapping labels (compare `assets/current/3-containers.png`). The label's size is estimated from its text, so an unusually wide font or a very dense spot can still overlap. |
| Routing changes undo/redo; read-only in View mode | pass | Browser run: Ctrl+Z took "rounded" back to "orthogonal", redo restored it; no Routing control in View mode |
| Dense diagrams understandable after arranging and zooming | pass | Arrange in the browser run; arcs and labels recomputed; `wp4-arc-zoomed.png` |
| A rectangular node has exactly 16 unique points; endpoints meet the visible outline | pass | `anchors.test.ts` (sixteen distinct places, quarter intervals, corner inset); browser: 16 handles on the hovered card, `wp4-points.png` |
| Several relationships attach at different points of one side; both ends can be repositioned with snap feedback | pass | `graph.test.ts` (three lines on one side at 25/50/75); browser: source dragged to bottom 25 %, target to the top right corner; one highlighted candidate while dragging, `wp4-snap.png` |
| Markers contextual in Edit mode, never in View mode | pass | Browser: 0 visible handles in View mode, also on hover; 16 on the hovered card in Edit mode; all cards' points while dragging |
| Manual endpoints stay through movement, arrangement and reopening; undo/redo; model unchanged; reset restores automatic | pass | Browser: `bottom 25 / top 100` unchanged after a card drag, after Arrange and after a reload; four undos walked back Arrange, Move and both end moves, two redos restored the ends; the model's relationship was byte-identical; dropping the end on another card changed nothing; Reset gave `null` for both ends and the routing |

## Verification performed

- `npx vitest run`: 62 files, 540 tests pass. New: `anchors.test.ts`, `routes.test.ts`, `Routing.test.tsx`, the point cases in `graph.test.ts`.
- Backend: "a line attaches at one of sixteen points and runs its own way" and "a layout puts a view back as it was" in `ViewContentsApiTest`; `McpViewsTest`, `McpTest`.
- Two browser runs on the showcase's container diagram (output in the session), results as in the table.

## Deviations and notes

- **Solid lines.** The mockups draw relationships dashed. `design/DESIGN.md` fixes Ruedi's line as solid `#666666`, and the specification asks to preserve the existing conventions and puts itself above the sample routes of the mockups. The lines stay solid.
- **"C4 default" and "Rounded orthogonal" draw alike today.** The default is "no routing of its own" and follows whatever the default is; "Rounded orthogonal" pins it for that line.
- **Lines for several relationships** (derived lines) have no points or routing of their own, as before: the view stores these per relationship.
- **Automatic points beyond five on a side** share points in order; top and bottom have five, left and right three.
- **Arcs on a curved line** are drawn on a chain of 32 straight pieces that follows the curve; at normal zoom it is not visible.
- Which of two crossing lines jumps is decided by direction, then by order in the view; it can change when a card moves.

## Next

WP5: the Import / export control (JSON in; JSON, SVG, PNG out), then the integrated review, including the browser test `frontend/e2e/views.spec.ts`, which still drives the old interface.
