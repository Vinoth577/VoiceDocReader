# Handoff

## Agreed behavior

- Auto-listening is a persisted preference; start after a PDF opens and stop when it closes.
- Search ignores case, supports phrases, navigates to matches, and cycles matches. No text highlighting.
- Fit width/height remain active through page changes and resize; manual zoom exits fit mode.
- Navigation requires explicit page wording; bare numbers do not navigate.
- Keep spoken page announcements and keep read-aloud separate from command recognition.
- Support Windows and Linux. Windows uses local System.Speech; Linux depends on Chromium Web Speech availability.

## Phase 2 — Shared actions

- Split document, viewer, and listening state. Shared actions serve toolbar, keyboard, and voice paths.
- Added fit modes, case-insensitive PDF text search, match cycling, and page feedback. Preserved PDF opening and read-aloud.
- Verification: source review; no runtime check.

## Phase 3 — Voice

- Added `frontend/voice-commands.js` for normalization and typed parsing of navigation, search, zoom, and fit commands. Unknown speech and unqualified numbers do nothing.
- Added Windows grammar and Linux Chromium Web Speech integration. Voice commands do not invoke read-aloud.
- Verification: source review only. Windows requires an installed English recognizer and microphone. Linux speech depends on the Electron/Chromium build and configured speech service.

## Phase 4 — Document/viewer and auto-listening

- Persisted auto-listen preference; starts after PDF load. Close PDF stops recognition and clears document/search state.
- Search cycles case-insensitive page matches; fit recalculates on page change and resize.
- Verification: `git diff --check` passed; native runtime not checked.

## Phase 5 — Verification and documentation

- Fixed Linux backend selection: renderer now selects Chromium Web Speech based on the platform instead of routing Linux through Windows IPC.
- Updated README with current controls, command examples, preference behavior, and Windows/Linux limitations.
- Verification: source checks and `git diff --check` passed. Native Windows/Linux GUI and microphone acceptance walkthroughs remain unverified in this environment; see platform limitations above.
