# askRuedi — three implementation work packages

Run in order, with a fresh agent session for each. Provide the selected WP Markdown, SHARED.md, linked mockups and previous handover(s). Each package is a deliverable, not an instruction to implement the others. The repository is the source of truth for APIs and domain constraints.

1. [WP1 — Model editor](WP1-MODEL-EDITOR.md): contextual tabs, containment tree, shared inspectors and CRUD, integrity, Views integration.
2. [WP2 — Model explorer](WP2-MODEL-EXPLORER.md): All elements and All relationships, global inventory filters and navigation.
3. [WP3 — Model health](WP3-MODEL-HEALTH.md): validation inventory, finding inspector, resolution links and refresh.

The left containment tree is owned by WP1; WP2 owns the global inventory workspaces. The original v3 priority labels are superseded by these delivery boundaries. Optional thumbnails, enhanced diagnostics, visual breakdowns, bulk editing, duplicate operations, dependency analysis and change history remain backlog unless explicitly requested. All screenshots are illustrative and may show navigation entries introduced by later packages.

Agent prompt: Implement only the assigned work package, following SHARED.md and the linked references. Inspect the existing repository and previous handovers, reuse existing architecture, run acceptance tests, and produce a handover. Do not begin the next package.
