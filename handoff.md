# Handoff

## Phase 2 � Shared application actions

- Split renderer state into document, viewer, and listening state.
- Routed page navigation, manual zoom, fit modes, and PDF text search through shared renderer actions; toolbar and keyboard navigation use the common page action.
- Added fit width/height controls and case-insensitive search with result cycling and page feedback. Search scans extracted PDF text and navigates to matching pages; text highlighting is not included.
- Preserved PDF opening, page announcements, and read-aloud as separate behavior. Existing voice dispatch is not redesigned in this phase.
- Verification: reviewed active renderer/UI wiring and current working tree changes. Runtime testing was not run.
## Phase 3 — Voice recognition and command dispatch

- Added `frontend/voice-commands.js` as the single transcript normalizer and typed command parser. It requires explicit navigation wording, supports spoken page number forms, search phrases, zoom, and fit commands, and returns `NO_MATCH` for unrelated speech. Read aloud is no longer a voice command.
- Routed recognized commands through the Phase 2 shared page, zoom, fit, and search actions. Invalid/out-of-range pages and no-match utterances do not trigger unrelated actions.
- Expanded the Windows recognizer grammar for the agreed command set and variable dictation after “search”; removed the bare-number grammar and report confidence for renderer-side rejection of low-confidence results.
- Added Linux recognition via Chromium Web Speech when available, using the same transcript parser/dispatcher. Unsupported Linux builds report an actionable status.
- Kept manual listening lifecycle events synchronized with the recognizer callbacks and retained existing automatic page announcements/read-aloud behavior.
- Verification: source-level review only; runtime verification on Windows and Linux has not been performed. Windows offline recognition requires an installed English System.Speech recognizer; Linux requires an Electron/Chromium Web Speech implementation and its configured speech service.


## Phase 4 - Document/viewer capabilities and auto-listening

- Added a separate auto-listen preference, persisted in Electron's user data directory and loaded at startup. When enabled, recognition starts after a PDF loads; manual listening remains available independently.
- Added Close PDF, which stops the active recognizer and clears document/search state. The manual voice button remains unavailable without an open PDF, matching the agreed listening scope.
- Case-insensitive PDF text search cycles through page matches, and fit width/height recalculates after page changes and window resize.
- Verification: git diff --check passed. Runtime verification on Windows and Linux has not been performed.
