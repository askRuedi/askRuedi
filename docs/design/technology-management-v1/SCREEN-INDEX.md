# Final screen index

All new reference states are in `assets/`. They are static screenshots rendered from a consistent design fixture; not production UI or an executable prototype. Do not implement invented extras from previous iterations. The two existing-app references are preserved unchanged. All other screenshots supersede their earlier versions.

| WP | Asset | Intended state / UX requirement |
|---|---|---|
| 1 | [Catalogue](assets/technology-catalogue.png) | Final four-entry navigation (WP1 only Catalogue); summary metrics, central filters, icon table, selected Kotlin inspector, guarded delete. |
| 1 | [Picker — browse](assets/technology-picker.png) | Existing Model hierarchy, selected Order Service, ordered icon rows, unselected catalogue choices. |
| 1 | [Picker — inline creation](assets/technology-picker-create.png) | No-match search, explicit create-and-assign action, preserve owner draft. |
| 1 | [Relationship picker](assets/technology-relationship.png) | Existing Views context, selected relationship, same reusable selector, first-two overflow label. |
| 1 | [Diagram rendering](assets/technology-diagram.png) | C4 nodes remain compact; first-three +N; edges retain descriptions; full list in inspector. |
| 2 | [Portfolio overview](assets/technology-overview.png) | Four-entry navigation; charts and actionable links; no selected inspector or history. |
| 2 | [Technology detail — Overview](assets/technology-detail.png) | Catalogue remains active; three detail tabs, direct owner metrics and system summary. |
| 2 | [Technology detail — Usage](assets/technology-detail-usage.png) | Separate element/relationship usage, exact owner and position, navigation. |
| 2 | [Technology detail — Related](assets/technology-detail-related.png) | Actual co-assignment counts, not inferred dependencies. |
| 2 | [Technology radar](assets/technology-radar.png) | All four workspaces; ring/sector mapping, numbered markers and matching list, unclassified outside plot, selected Kafka inspector. |
| 2 | [Usage analysis](assets/technology-usage.png) | Element rows, selected technology columns, scoped totals, element/relationship switch, co-occurrence. |
| 2 | [Merge](assets/technology-merge.png) | Separate example variant, target and sources, impact, metadata conflict and explicit confirmation. |
| 3 | [Model Health](assets/technology-health.png) | Zero errors; advisory severity, actual owner links, candidate checks only if reachable and useful. |

Existing context: [Model editor](assets/reference-model-editor.png), [Views](assets/reference-views.png).

Sample data: [example-data.json](example-data.json). It is only for explaining reference counts; the implementation agent must inspect actual domain rules and generate production data dynamically. The diagram shows a subset of owners/relationships, as expected for a view; Audit Log is not visible. The merge variant extends the baseline with two extra catalogue entries and three source assignments.

## Cross-check before implementation

- Use only the final PNGs listed here; no superseded screenshots are included.
- Confirm each workspace keeps the proper sidebar and the inspector follows selection.
- Verify all editable technology fields use the same ordered reference selector, including legacy compatibility writes through the canonical resolver.
- Verify lifecycle and radar enums are distinct; plotted marker IDs, rings and quadrant mapping match catalogue data.
- Verify usage totals against actual distinct owners and scope; merge preview against actual transactional changes.
- Verify Model Health severities and reachability using existing enforced constraints, not artificially invalid fixtures.
- Follow the work package acceptance criteria and document any necessary deviations after inspecting the repository.

## WP4 — Extension screens

These override the earlier picker/create and icon interactions only; other WP1–WP3 screen designs are retained.

| Asset | Purpose |
|---|---|
| [Mixed results](assets/wp4-picker-mixed.png) | Distinct workspace results, starter suggestions and custom creation |
| [Empty workspace](assets/wp4-picker-empty.png) | Angular suggested without existing catalogue entries |
| [Icon field](assets/wp4-icon-field.png) | Technology inspector with Choose icon |
| [Library picker](assets/wp4-icon-library.png) | Searchable logo grid and explicit confirmation |
| [Custom upload](assets/wp4-icon-upload.png) | Upload tab with selected-file preview |
| [File storage](assets/wp4-file-storage.png) | Deployment-scoped local storage configuration |

[Interactive prototype](prototypes/wp4-technology-ux.html) — browser-only demo with illustrative data and logos; no backend, real storage or production manifest.
