# WP4 — Relationship routing and default arc jumps

**Depends on:** WP1–3  
**Next:** WP5 — Creation and transfer

Read [SHARED.md](SHARED.md) first. This specification is limited to UI/UX.

## Visual references
- [07-edge](assets/mockups/07-edge.png)
- [08-lines](assets/mockups/08-lines.png)
- [17-connection-points — node attachment detail](assets/mockups/17-connection-points.svg)

See also the [mockup gallery](mockup-gallery.html).

## Objective
Improve relationship legibility in dense architecture diagrams while preserving fixed C4 appearance.

## Work items
- WP4.1 — Fixed appearance: preserve C4 default styling, including existing element and relationship conventions. No global line-style configuration or global jump toggle.
- WP4.2 — Local routing: expose routing choices only for a selected relationship in Edit mode, as in screen 08: C4 default, rounded orthogonal, orthogonal, straight and curved. Provide reset to default. These choices are local route geometry, not global visual styling.
- WP4.3 — Arc jumps: render small, clear arc-shaped line jumps by default at crossings, so crossing relationships are not mistaken for junctions. Do not require manual activation. Distinguish crossings from genuine connections; only one line bridges a crossing, never both. Avoid arcs at shared endpoints, actual junctions or coincident segments. Keep arrowheads and endpoints understandable.
- WP4.4 — Legibility: improve route and label placement to avoid obscuring nodes, labels or crossings. Maintain readability during pan, zoom, movement and arrangement. Preserve relationship meaning and direction.
- WP4.5 — Integration: local routing adjustments respect View/Edit boundaries and support undo/redo and change feedback. Resetting a local override is discoverable.

- WP4.6 — Multiple connection points: standard rectangular C4 nodes offer 16 distinct attachment points, following the draw.io rectangle distribution: four corners and three interior points at 25%, 50% and 75% along each of the four edges. Use draw.io’s corresponding default connection-point distribution for other existing node shapes where a comparable shape exists; otherwise use visually appropriate perimeter points. On rounded rectangles, attach to the visible outline near the nominal corner positions, not to empty space. Do not introduce new node shapes solely for this requirement. Show subtle markers only in Edit mode when relevant (hover/selection or endpoint adjustment); hide all editing markers in View mode. Highlight the candidate point while dragging a relationship endpoint and snap on drop. Allow either endpoint of an existing relationship to move to a different point on the same node without changing the underlying relationship. Distinct relationships should use separate attachment points where practical; keep manually chosen points stable when moving or arranging nodes and when reopening the diagram. A deliberate routing reset may restore automatic placement; make its effect clear. Automatic placement can choose an appropriate available point, but must not silently override manual placement. Endpoint adjustments support undo/redo. No additional settings panel or custom point editor is required.

### Draw.io reference (verified 11 December 2026)

- [Official rectangle defaults in Shapes.js](https://github.com/jgraph/drawio/blob/dev/src/main/webapp/js/grapheditor/Shapes.js#L10613-L10628) (`mxRectangleShape.prototype.constraints`): 16 unique positions. The same file defines shape-specific defaults.
- [Official fixed versus floating connector guidance](https://www.drawio.com/docs/manual/connectors/connector-fixed-vs-floating/): fixed endpoints remain at the chosen point; target points highlight during attachment.
- [Official connection point documentation](https://www.drawio.com/docs/manual/shapes/shape-connection-points-customise/) and [contextual point visibility](https://www.drawio.com/docs/manual/editor/panels/connection-points-hide/).

Use the draw.io point distributions and attachment interaction as the reference wherever applicable. Reproduce the user-facing behavior in askRuedi; no draw.io dependency, source-code reuse, arbitrary perimeter-point editor, or floating-connector mode is mandated. The implementing agent determines feasibility and reports any necessary deviation. The rectangular 16-point distribution is mandatory.

## Boundaries
No global appearance controls, jump toggles, palette changes, extra diagram notation or unrelated features. This is a user-facing routing and rendering requirement, not a prescribed geometry algorithm, React Flow implementation or library decision.

## Acceptance criteria
- [ ] C4 default appearance is preserved, with no global line-style selector or jump setting.
- [ ] Crossing relationships visibly use an arc jump by default without creating misleading junctions.
- [ ] Routing choices and reset are discoverable only for the selected relationship in Edit mode; other relationships are not restyled.
- [ ] Labels and arrowheads are legible and do not unnecessarily overlap nodes, other labels or crossings in representative layouts.
- [ ] Routing changes can be undone/redone and remain read-only in View mode.
- [ ] Dense diagrams remain understandable after arranging and zooming.

- [ ] A standard rectangular C4 node has exactly 16 unique points: corners and quarter intervals on each side. Existing non-rectangular shapes follow comparable draw.io patterns where applicable; endpoints meet the visible outline.
- [ ] Several incoming/outgoing relationships can attach at different points on the same side; both endpoints can be repositioned on their existing nodes with clear snap feedback.
- [ ] Attachment markers appear contextually in Edit mode, never in View mode; existing C4 appearance and automatic arc jumps remain intact.
- [ ] Manually chosen endpoints stay attached at the selected locations after node movement, arrangement and reopening; endpoint changes support undo/redo and do not change model relationship meaning. A deliberate reset can restore automatic placement.

## Verification
Use a diagram with at least one crossing and inspect it at multiple zoom levels. Test each local route option and reset, then undo/redo; arrange the diagram and recheck crossings and labels. Capture selected relationship, route picker and a close-up of a default arc jump. Compare screens 07–08 and the gallery arc detail.

Test a node with at least three relationships on one side, move each end to a different point on the same node, check snap feedback, move and arrange the node, undo/redo the adjustment, then reopen the diagram and verify the saved attachment positions. Switch to View mode and check that markers disappear while the chosen attachments remain. Compare the result against detail 17.
