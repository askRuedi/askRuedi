# Agent prompt — views-editor-v2 (complete initiative)

Implement the complete **views-editor-v2** initiative in askRuedi, using one implementation session for WP1–WP5. The design package is in `docs/design/views-editor-v2/`.

## Start here

Read `README.md`, `SHARED.md` and all five WP specifications in that directory. Inspect the 16 screen mockups and the additional connection-point detail in `assets/mockups/` and use `mockup-gallery.html` for an overview. Review `assets/current/` and the existing application to understand the behavior to preserve. Follow existing repository instructions and conventions.

The WP specifications and SHARED.md define the user-facing requirements. The mockups define the visual direction; example diagram content is illustrative. This is a UI/UX specification, not a technical architecture specification. Technical choices belong to you, based on the existing codebase. Do not introduce unrelated features, technical redesigns or unnecessary dependencies.

## Execute in order

| WP | Specification | Focus |
|---|---|---|
| WP1 | `WP1-CANVAS-NAVIGATION.md` | Canvas-first workspace, library, navigation and focus |
| WP2 | `WP2-VIEW-EDIT-MODES.md` | View/Edit modes, undo/redo and settings |
| WP3 | `WP3-CONTEXTUAL-EDITING.md` | Contextual editing and C4 navigation |
| WP4 | `WP4-RELATIONSHIP-ROUTING.md` | Relationship routing, fixed C4 styling, default arc jumps, draw.io-based connection points (16 on rectangles) |
| WP5 | `WP5-CREATION-TRANSFER.md` | Creation, JSON import, JSON/SVG/PNG export, integrated UX review |

For each WP:

1. Review its specification and linked mockups. Confirm the previous WPs are in place and account for their recorded gaps.
2. Implement the work items. Respect WP scope boundaries, preserve existing behavior, and maintain consistency across the initiative. Do not implement future controls solely because they appear in a mockup. WP boundaries are organizational, not architectural.
3. Run relevant existing checks and the WP verification scenarios. Validate the user-facing acceptance criteria in the running application, capture representative screenshots, and check for regressions.
4. Create or update the corresponding `docs/design/views-editor-v2/HANDOVER-WP<n>.md` using the checkpoint requirements below.
5. Continue directly to the next WP without requesting intermediate approval or starting a new session. Resolve blocking prerequisites before dependent work; if an issue cannot be resolved, record it, continue with unaffected work where safe, and report the limitation accurately.

Before WP4, consult the official draw.io references linked in the WP4 specification. Match its connection-point distributions for comparable existing node shapes where feasible, with the 16-point rectangular pattern mandatory. Do not adopt a new dependency or copy source merely to satisfy the visual reference.

## Implementation checkpoints

The implementing agent creates `HANDOVER-WP1.md` through `HANDOVER-WP5.md` only after actual implementation and verification of the respective WP (or to record a partial/blocked WP). These are implementation outputs, not supplied design inputs. Each checkpoint includes:

- WP status: complete / partial / blocked, with reason if not complete.
- Implemented user-facing changes, linked to the work items, and relevant implementation locations.
- Acceptance criteria: pass / fail / not verified for each criterion, with evidence.
- Verification performed, actual results and screenshot locations.
- Material deviations, rationale, known regressions and outstanding issues.
- Remaining prerequisites and the next action or, for WP5, overall initiative status.

Use checkpoints to preserve context across compaction or interruptions. If resuming an existing implementation, read the latest available handovers, verify actual repository state and continue from the first unfinished WP; do not repeat completed work unnecessarily. Do not fabricate handovers, test results or screenshot references.

## Final integrated review

After WP5, review the entire Views Editor against SHARED.md, all WP acceptance criteria and all 16 mockup scenarios plus the connection-point and arc-jump details. Test the relevant C4 diagram levels and cross-WP workflows, including View/Edit transitions, undo/redo, contextual editing, fixed C4 styling with automatic arc jumps, draw.io-based contextual connection points (16 on rectangles), endpoint snapping and stability through movement/arrangement/reopening, and per-diagram import/export including clean SVG/PNG and supported JSON round-trip layout fidelity. Verify that existing functionality remains intact and the editor feels coherent rather than a collection of separate features.

Correct identified regressions and update affected checkpoints with the final verification results. Report screenshots, checks performed, unresolved requirements, deviations and their rationale. Do not claim the initiative is complete while mandatory acceptance criteria remain unmet or unverified. The final response should summarize the full initiative and link to the five actual handover documents.
