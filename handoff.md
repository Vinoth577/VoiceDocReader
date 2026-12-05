# Handoff

## Phase 2 — Shared application actions

- Split renderer state into document, viewer, and listening state.
- Routed page navigation, manual zoom, fit modes, and PDF text search through shared renderer actions; toolbar and keyboard navigation use the common page action.
- Added fit width/height controls and case-insensitive search with result cycling and page feedback. Search scans extracted PDF text and navigates to matching pages; text highlighting is not included.
- Preserved PDF opening, page announcements, and read-aloud as separate behavior. Existing voice dispatch is not redesigned in this phase.
- Verification: reviewed active renderer/UI wiring and current working tree changes. Runtime testing was not run.