# WP1 — Canvas-first workspace and navigation

**Depends on:** Existing Views Editor  
**Next:** WP2 — View and Edit modes

Read [SHARED.md](SHARED.md) first. This specification is limited to UI/UX.

## Visual references
- [01-library](assets/mockups/01-library.png)
- [02-landscape](assets/mockups/02-landscape.png)
- [03-context](assets/mockups/03-context.png)
- [04-view](assets/mockups/04-view.png)
- [05-edit](assets/mockups/05-edit.png)
- [12-components](assets/mockups/12-components.png)
- [13-focus](assets/mockups/13-focus.png)

See also the [mockup gallery](mockup-gallery.html).

## Objective
Make the diagram the primary workspace and the library a useful starting point. Establish the common layout across all C4 levels.

## Work items
- WP1.1 — View library: replace the mostly empty overview with a structured list/library of views, clear C4 types, scope information and previews as shown in screen 01. Keep filtering and a discoverable create entry point; preserve the existing creation flow until WP5.
- WP1.2 — Workspace shell: show active diagram title, type and scope; keep existing askRuedi navigation and identity. Remove the always-open right-hand properties form from the default canvas. Preserve access to existing settings and editing capabilities during the transition until their final presentation in WP2/3.
- WP1.3 — Collapsible view navigation: retain grouped C4 views and active selection; make navigation easy to collapse and restore. Switching diagrams remains discoverable.
- WP1.4 — Canvas controls: retain pan, zoom, fit-to-view and minimap; frame the diagram legibly on opening. Controls should not consume unnecessary canvas space.
- WP1.5 — Focus mode: hide navigation and nonessential chrome, offer a clear exit, and restore orientation on return.

## Boundaries
Do not implement history, edit-mode behavior, new inspector content, routing, or new transfer/creation dialogs in WP1. Controls from later WPs shown in the mockups are not requirements for this work package. Do not remove existing functions without preserving a usable access path until the successor WP replaces it.

## Acceptance criteria
- [ ] Library shows existing views, grouped by C4 type, with clear preview/scope information where applicable and an obvious create action.
- [ ] Landscape, context, container and component views share the new shell and display their active title/type/scope correctly.
- [ ] Opening a diagram does not leave a persistent properties editor occupying the right side.
- [ ] Left navigation collapses and restores without losing the active diagram or user orientation.
- [ ] Pan, zoom, fit and minimap remain usable; focus mode enters and exits predictably.
- [ ] Existing diagram navigation and access to existing functions still work.

## Verification
Open every C4 diagram level; filter and switch views; collapse/restore navigation; pan, zoom, fit and enter/exit focus. Capture library, landscape, context, container, component and focus screenshots. Compare layout against screens 01–05, 12–13.
