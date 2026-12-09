# Technology management v1 — implementation sequence

Extract this standalone package into `docs/design/technology-management-v1/`. Keep the earlier Model module specifications and handovers in `docs/design/model-module-v2/` unchanged. This package has its own numbering and shared contract. It assumes the Model module is implemented; inspect the existing code and its handovers. This package's SHARED.md takes precedence for technology behavior and Model Health rule eligibility.

| Session | Specification | Outcome |
|---|---|---|
| 1 | [WP1-TECHNOLOGY-FOUNDATION.md](WP1-TECHNOLOGY-FOUNDATION.md) | Entities, ordered assignments, migration, picker, catalogue and integrations |
| 2 | [WP2-TECHNOLOGY-INTELLIGENCE.md](WP2-TECHNOLOGY-INTELLIGENCE.md) | Overview, radar, usage analysis, details and consolidation |
| 3 | [WP3-TECHNOLOGY-HEALTH.md](WP3-TECHNOLOGY-HEALTH.md) | Reachable findings and integrated verification |

Use a fresh context per session; finish testing and handover before the next. WP1 must be independently deployable. WP2 builds on WP1; WP3 reuses existing Model Health and technology navigation. Apply reachability rules to existing Model Health even if its implementation is incomplete. Never reintroduce canonical technology strings. Do not commit or push without authorization.

Track implementation against [GitHub issue #17](https://github.com/askRuedi/askRuedi/issues/17). See [AGENT-PROMPTS.md](AGENT-PROMPTS.md). The final package includes 13 reconciled browser-rendered UI reference states and two existing-app reference screenshots. See [SCREEN-INDEX.md](SCREEN-INDEX.md) and [SHARED.md](SHARED.md) for the UX contract. Use actual components and data. The example fixture is illustrative only. Repository architecture has not been inspected. Total agent context depends on repository and tool output size.
