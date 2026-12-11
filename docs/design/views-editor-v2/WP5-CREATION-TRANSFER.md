# WP5 — View creation and per-diagram import/export

**Depends on:** WP1–4  
**Next:** Final integrated UX review

Read [SHARED.md](SHARED.md) first. This specification is limited to UI/UX.

## Visual references
- [01-library](assets/mockups/01-library.png)
- [04-view](assets/mockups/04-view.png)
- [05-edit](assets/mockups/05-edit.png)
- [11-new](assets/mockups/11-new.png)
- [15-transfer](assets/mockups/15-transfer.png)
- [16-import](assets/mockups/16-import.png)

See also the [mockup gallery](mockup-gallery.html).

## Objective
Complete the diagram lifecycle with guided creation and clear per-diagram import/export, then verify the entire redesigned editor.

## Work items
- WP5.1 — Create view: compact dialog reachable from the library/navigation create action; offer system landscape, system context, container and component diagram types, scope where applicable, and name. Show relevant fields for the chosen type and clear create/cancel actions.
- WP5.2 — Per-diagram transfer: add an Import / Export control in the active diagram header, available in both View and Edit modes, as shown in the reference screens. Clearly label Import JSON and Export JSON, SVG and PNG. Do not add unsupported formats or a global workspace transfer action as a substitute.
- WP5.3 — Import: file selection for JSON only; show the selected file, disable confirmation until a file is selected, allow cancellation without change, make any material effect on the active diagram clear before confirmation, require explicit confirmation, and provide clear success or failure feedback. Keep the active diagram context clear. An explicit confirmed import does not enable general editing in View mode.
- WP5.4 — Export: expose distinct JSON, SVG and PNG actions for the active diagram. Exporting must not change the diagram. Report success/failure clearly; the diagram output should be usable, not just a screenshot of the surrounding editor UI. SVG/PNG must retain the diagram’s visible C4 appearance, selected attachment locations, routes, labels and arc jumps, without selection highlights, connection markers or editor chrome. JSON export/import must preserve the view layout, including manually chosen attachments, in an appropriate supported round trip.
- WP5.5 — Integrated review: verify all 16 mockup states, the default arc detail and connection-point detail 17, all four C4 levels, mode safety, history, contextual editing, settings, focus, routing, endpoint repositioning, creation and transfer. Correct in-scope UX regressions found in this review; report remaining issues and material deviations.

## Boundaries
No JSON schema, file compatibility rules, import merge/overwrite strategy, serialization approach or image-generation technique is defined by this UI/UX package. The implementing agent determines these based on the existing application and project requirements. Do not add additional formats, unrelated lifecycle features or architecture changes solely for the redesign.

## Acceptance criteria
- [ ] All four C4 view types can be selected in the creation dialog; scope appears where applicable; cancel leaves existing views unchanged.
- [ ] Each active diagram exposes Import JSON and Export JSON/SVG/PNG, with unambiguous scope and no extra formats.
- [ ] Import allows file selection, explicit confirmation and cancellation; invalid/failed import receives clear feedback and cancellation makes no change.
- [ ] All three exports produce their requested format for the active diagram, with clear feedback and no diagram modification; SVG/PNG retain routes, labels, chosen endpoints and default arc jumps without editing markers or editor chrome. A supported JSON export/import round trip retains the diagram layout and manually chosen attachments.
- [ ] All prior WP criteria are rechecked, or previously verified with no relevant regression; all 16 reference states, default arc jump and connection-point detail 17 are reviewed.
- [ ] Final report includes actual validation outcomes, screenshots, any deviations and remaining gaps.

## Verification
Create views for each C4 level; cancel creation. Open transfer in a diagram, cancel JSON import, exercise successful and failed imports with appropriate project test data, and export all three formats. Inspect exported artifacts and ensure they correspond to the active diagram. Use a supported JSON round trip and a crossing with manually positioned endpoints to verify layout fidelity; compare SVG/PNG against the clean View mode. Repeat on another diagram to check per-diagram scope. Complete the integrated UX review and capture 11, 15, 16 plus any missing earlier states.
