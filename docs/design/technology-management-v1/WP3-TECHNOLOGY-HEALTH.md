# WP3 — Model Health refinement and technology integration

Read SHARED.md (especially rule eligibility), Model module WP3 (`../model-module-v2/`) and technology WP1 and WP2 and available handovers. Audit the entire existing Model Health rule catalogue, not only new rules. Keep existing integrity constraints and mutation tests. Remove/skip unreachable duplicate health checks and their artificial health fixtures, not the underlying integrity enforcement. Do not weaken database or backend rules. If model-module-v2 WP3 is incomplete, apply the shared eligibility contract to its remaining work.

![Technology findings](assets/technology-health.png)
The example shows zero errors, two warnings and one suggestion. JDBC is locally marked Deprecated in the example and used by two relationships; Audit Log has no technology; LLM API has no radar recommendation. These are illustrative candidates, not hardcoded findings. Implement only those meeting the eligibility contract.

## Candidate rules (not mandatory checklist)
| Candidate | Suggested severity | Eligibility |
|---|---|---|
| Retired technology still assigned | Warning | Reachable if assignment allowed; actionable owner links |
| Deprecated technology still assigned | Warning | Reachable if assignment allowed; migration planning |
| Missing technology for applicable owner | Warning | Only if applicable kinds can legitimately be empty and documentation gap is useful |
| Potential semantic duplicates | Suggestion | Use deterministic conservative heuristic or explicit alias conflict; never auto-merge |
| Unclassified technology category/recommendation | Suggestion | Only if useful; unknown migration defaults are allowed |
| Unused technology | Suggestion | Avoid noise for planned/assessed/retired; preferably show as neutral portfolio filter unless meaningful policy exists |
| Missing reference, duplicate assignment, invalid order, invalid enum | Error | Omit if enforced impossible across all supported paths; test at write boundary instead |
| Hold technology in use | None by default | Existing use not necessarily prohibited; no inference from recommendation |

Review existing containment, relationship, view and metadata checks with same eligibility test. Intentional view exclusions are not integrity errors. Findings must be actionable, scoped to actual data and traceable to rule and owner. Reuse existing severity/filter/inspector patterns, don't create another health engine. For portfolio-level issue show technology entity and affected owners; choose per-technology or per-owner aggregation consistently and disclose counts. Resolution actions open technology catalogue, usages, or owner edit; no automatic reassignment, merge or retirement. Refresh after relevant supported UI/API/MCP mutations and metadata changes via existing invalidation semantics. No need to fabricate errors; zero errors is normal.

## Verification and acceptance
Create a rule decision matrix (candidate, implemented/excluded, enforceability evidence, scenario, severity, action, test). For each implemented finding reproduce with supported mutations or realistic legacy data; show it disappears after correction. For excluded impossible findings verify existing write rejection tests where appropriate. Test deprecated/retired assignments, lifecycle/radar independence, rename/reorder, merge/delete, migration, permissions, tenant separation, stale finding handling and links. Run integrated regression Model module model-module-v2 WP1–WP3 and technology WP1–WP2, Views, API/MCP and import/export; report actual test results. Browser verify health screen and cross-module flows. Document HANDOVER-WP3.md including final rule matrix, limitations and deployment considerations. No redundant validation engines, no fake data.
