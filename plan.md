# VoiceDoc Reader Architecture Migration Plan

## Goal

Refactor the current Electron PDF reader so voice is handled as an explicit command interface. Implement only the requested core controls:

- Listening mode: a manual on/off toggle and a separate auto-on preference.
- `next page`, `previous page`, and `go to <page number>`.
- `search <word or phrase>`.
- `zoom in` and `zoom out`.
- `fit to width` and `fit to height`.

The existing PDF opening and read-aloud capability should continue to work unless a clarification during implementation changes that scope. Read-aloud is separate from voice command execution.

## Current project map

The project is a small Electron application. The active app is under `frontend/`:

| Area | Current files | Responsibility today |
|---|---|---|
| Electron main process | `main.js` | Creates the window, opens PDF files, starts/stops the Windows PowerShell speech process, forwards recognition events. |
| Secure renderer bridge | `preload.js` | Exposes PDF dialog and voice IPC methods to the renderer. |
| UI | `index.html`, `style.css` | Toolbar, PDF canvas, read/voice buttons, status text. |
| PDF and interaction logic | `renderer.js` | Loads and draws PDF.js pages, maintains page/zoom/text state, handles UI/keyboard events, parses voice commands, reads pages aloud. |
| Speech recognition | `windows-speech.ps1` | Builds a Windows `System.Speech` recognizer with a fixed command grammar and emits JSON events. |
| Other JS modules | `pdf.js`, `backend.js`, `filemanager.js` | Small helpers that are not imported by the active renderer. |
| PDF.js viewer assets | root `viewer/` and `frontend/viewer/` | Empty files in this checkout; the active renderer imports PDF.js from `frontend/node_modules`. |

`README.md` documents the current one-command-at-a-time voice flow. The project has no separate backend service; the `backend/` directory contains no source files. `package.json` runs Electron directly and bundles frontend contents. Dependency and generated/bundled files are not part of the proposed application architecture.

## Diagnosis: why voice commands are missed or misinterpreted

1. **Recognition and command handling are split across two limited grammars.** `windows-speech.ps1` decides which phrases can be recognized, then `renderer.js` separately interprets the transcript. Both lists must be updated in sync. Currently the recognizer accepts a fixed list plus page-number forms; it has no `search`, `fit to width`, or `fit to height` grammar.
2. **The page-number grammar omits natural wording.** It permits `go to page <number>`, `jump to page <number>`, `page <number>`, and a bare number. It does not permit `page number one` / `page no one`, so those likely produce a no-match. The renderer does recognize some `page <number>` and `go to <number>` shapes, but cannot handle a phrase the recognizer never emits.
3. **A recognized number can be treated as navigation without command context.** The renderer parses a page number from the entire transcript when no earlier action matched. That makes the bare-number grammar ambiguous and can turn incidental speech into a page jump.
4. **Reading and command recognition are separate mechanisms with confusing feedback.** The Read button uses browser speech synthesis to read extracted PDF text. Voice recognition calls `applyVoiceCommand`; it only starts reading when a recognized `read ...` phrase is received. Each rendered page also speaks a short â€œPage Nâ€ announcement. These actions can make speech behavior appear coupled, but there is no path in `applyVoiceCommand` that reads the page for an unrecognized `page no 1` phrase.
5. **The UI only exposes a manual recognizer toggle.** Recognition starts only after pressing Voice, and the listener stays active until stopped. There is no saved auto-on preference or explicit listening mode state. Errors and recognizer lifecycle events update button/status fields independently.
6. **PDF actions are not behind a shared command/action boundary.** Buttons, keyboard shortcuts, and voice code each make direct calls to page/zoom behavior. Search and fit modes do not exist, so adding them directly to the current renderer would grow this coupling.

The most likely cause for the reported â€œpage no 1â€ wording is the missing phrase in the Windows recognition grammar. The existing code does not support the requested search/fit commands at all. The claimed full-page reading after that phrase is not explained by the current command dispatcher; it should be checked against the user's exact spoken phrase and whether Read was active during implementation clarification.

## Proposed target architecture

Keep the app as a local Electron application and keep the existing Windows offline recognizer for this migration. Refactor responsibilities inside the existing app rather than introducing a server or changing speech providers before those choices are clarified.

```text
Windows speech recognizer (PowerShell/System.Speech)
        â”‚ transcript + lifecycle events over IPC
        â–¼
Voice service (renderer)
  â”œâ”€ normalizes transcript
  â”œâ”€ parses into a typed command or an explicit no-match
  â””â”€ reports listening/error/status state
        â”‚ typed command
        â–¼
Command controller
  â”œâ”€ validates command against document state
  â””â”€ calls shared document/viewer actions
        â”‚
        â”œâ”€ PDF document service (load, page count, text/search)
        â”œâ”€ viewer controller (page navigation, zoom, fit modes)
        â””â”€ UI state/rendering (toolbar, status, search result)
```

### Responsibility boundaries

- **Main process:** own the speech child-process lifecycle and safe IPC. Ensure child shutdown on window close, repeated start, explicit stop, and app exit. Keep OS-specific process details out of the renderer.
- **Preload:** expose narrow, named APIs for starting/stopping recognition, delivering events, and reading/writing the auto-on preference. Do not expose raw IPC or Node APIs.
- **Voice service/parser:** normalize punctuation and case; parse complete utterances into explicit command types (`NEXT_PAGE`, `PREVIOUS_PAGE`, `GO_TO_PAGE`, `SEARCH`, `ZOOM_IN`, `ZOOM_OUT`, `FIT_WIDTH`, `FIT_HEIGHT`). Do not infer navigation from an unqualified number. Unknown/ambiguous commands should report a useful no-match and do nothing.
- **Speech grammar:** accept the supported command phrases and number forms needed by the parser, including the requested â€œpage numberâ€ wording. Keep grammar and parser forms documented together. Search should capture a variable word/phrase rather than enumerating possible search terms.
- **Command controller:** be the single dispatch point for voice commands. Validate page bounds and document availability, then call the same actions used by toolbar controls. Keep speech output for reading distinct from command recognition.
- **PDF/document service:** own loaded PDF and text extraction/search behavior. Search page text with PDF.js, return matching page(s), navigate to a match, and expose match status. Search highlighting is not assumed until clarified.
- **Viewer controller:** own current page, zoom scale, and fit mode. Calculate fit-width/fit-height from the viewer container and current page viewport; recompute after resize, page change, and document load. Manual zoom should leave fit mode predictably, to be settled in clarification.
- **UI:** provide separate manual listening and auto-on controls, visible listening/error state, fit/search controls if useful for parity, and page/search feedback. Auto-on should be a persisted preference; actual listening should start only when the required document/session conditions are met, pending clarification.
- **Read aloud:** retain as a separate feature. Page announcements should not be confused with command results; the implementation clarification should decide whether automatic spoken page announcements stay enabled.

## Migration phases

### Phase 1 â€” Agree on behavior before coding

After plan approval and before implementation, ask the user the clarifications listed below. Record the agreed answers in the implementation handoff and use them to finalize command wording, persistence, search behavior, and UI details.

### Phase 2 â€” Establish shared application actions

- Separate document state, viewer state, and listening state so their transitions are explicit.
- Create shared actions for page navigation, zoom, fit, and search. Connect existing toolbar and keyboard controls to those actions before wiring voice commands.
- Preserve PDF opening and read-aloud behavior; remove duplicate/unused helpers only after confirming they have no active callers.

### Phase 3 â€” Refactor voice recognition and command dispatch

- Define the command types and parser behavior in one renderer-side module/service.
- Update the Windows grammar for all agreed commands and spoken page-number forms; emit transcripts and recognizer errors consistently.
- Dispatch recognized commands through the shared action layer; invalid pages, missing documents, no-match, and low-confidence results must not trigger unrelated actions.
- Make listener start/stop idempotent and keep UI state synchronized with actual process lifecycle.

### Phase 4 â€” Add requested document/viewer capabilities

- Implement PDF text search, result feedback, and navigation to the selected/first match according to clarified behavior.
- Implement fit-to-width and fit-to-height using the available viewer dimensions, plus resize/page recalculation.
- Add manual listening toggle and a distinct persisted auto-on toggle; handle app startup, PDF open/close, and recognition errors according to agreed behavior.

### Phase 5 — Verify and document

- Validate command parsing, UI wiring, app startup scripts, and source integrity in the available workspace.
- Walk through the acceptance checklist on Windows and Linux where native environments and microphone services are available; record unavailable runtime checks explicitly.
- Update README command instructions and document platform limitations.
- Add a compact Phase 5 entry to `handoff.md` with changes, verification, and remaining runtime checks.

## Acceptance checklist

- Manual listening can be turned on and off, and the displayed state tracks recognizer state including startup failure and unexpected stop.
- Auto-on preference persists across app restarts and follows the agreed startup/document conditions.
- Each supported command works through speech and its corresponding UI action where applicable: next, previous, go to page, search, zoom in/out, fit-width, fit-height.
- Page navigation accepts agreed spoken number formats, rejects page 0/out-of-range pages safely, and does not treat unrelated speech or an unqualified number as navigation.
- Search finds text across PDF pages and presents/navigates results according to the agreed behavior; no-result feedback is clear.
- Fit modes use the viewer dimensions and remain correct after window resize and page changes.
- Voice commands do not invoke read-aloud. Read-aloud remains an independent action; any automatic page announcement follows the clarified decision.
- Existing PDF open, button navigation, keyboard navigation, and rendering continue to work.
- Unsupported platforms and missing microphone/recognizer conditions show an actionable status rather than leaving the app in a false â€œlisteningâ€ state.

## Clarifications required before implementation

1. **Auto-on behavior:** Should auto-on mean start listening as soon as the app opens, only after a PDF opens, or resume the last listening state? Should the preference be remembered across restarts? 
only on after open the pdf
2. **Listening scope:** While enabled, should the recognizer continuously listen for multiple commands (current behavior) until toggled off, including when no PDF is open?
NO that should auto turn off when pdf closed
3. **Search results:** Should `search <word/phrase>` jump to the first match, cycle through matches, show a results list, highlight matches, or some combination? Should matching ignore case?
yes, and ignore cases, and able to cycling.
4. **Search input grammar:** Should multi-word phrases be supported, and how should the user indicate where a search phrase ends in continuous listening (for example, a pause or a â€œsearch forâ€ prefix)?
No strict grammars , just activate when "searh-word and search-phrase" this is enough for this searhing. 
5. **Fit commands:** Confirm that the phrases are â€œfit to widthâ€ and â€œfit to heightâ€. Should manual zoom exit fit mode, and should fit mode remain active as the window is resized? YES
6. **Page-number phrasing:** Confirm desired spoken forms such as â€œgo to page oneâ€, â€œpage number oneâ€, â€œpage no oneâ€, and whether bare numbers like â€œoneâ€ should ever navigate.
yeah like this go-to-page <number>

7. **Speech feedback:** Should automatic â€œPage Nâ€ announcements remain? Should successful commands or search results be spoken, displayed only, or both?
YES. always
8. **Platform support:** Is Windows-only offline recognition acceptable for this scope, or is cross-platform voice support required now?
should support fot both windows and linux. 
9. **Architecture scope:** Should the unused `pdf.js`, `backend.js`, `filemanager.js`, empty `backend/`, and empty viewer assets be removed as part of cleanup, or retained for later work?
do what is reccommeded. 

## Current workspace note

At the time of this plan, `frontend/main.js`, `frontend/renderer.js`, and `frontend/windows-speech.ps1` already contain uncommitted edits. This plan is based on the current working-tree versions; those edits should be preserved and reviewed before implementation changes are made.
