# VoiceDoc Reader

VoiceDoc Reader is an Electron desktop app for opening and browsing PDFs, searching extracted text, controlling the viewer by voice, and reading the current page aloud.

## Features

- Open and view local PDF files
- Navigate pages with toolbar buttons, arrow keys, or voice
- Zoom manually or fit a page to width/height
- Search extracted PDF text case-insensitively and cycle through matching pages
- Use manual continuous listening or persist auto-listen for when a PDF opens
- Read the current page aloud independently from voice commands
- Hear a “Page N” announcement when a page renders

## Voice commands

Open a PDF, then select **Voice** to start continuous listening. Select **Stop** to stop. Enable **Auto-listen when PDF opens** to remember that preference across app restarts; listening starts after a PDF opens and stops when it closes.

Supported phrases include:

- `next page`, `previous page`
- `go to page five`, `go to page 5`, `page number five` (bare numbers are ignored)
- `search for quarterly results` (case-insensitive; repeat search or use the match buttons to cycle)
- `zoom in`, `zoom out`, `fit to width`, `fit to height`

Voice commands do not start read-aloud. Use **Read** separately. Page changes retain the spoken “Page N” announcement.

Windows uses the installed English Windows speech recognizer through System.Speech and processes recognition locally. It requires microphone access and an installed English recognizer. Linux uses Chromium Web Speech when the Electron build and speech service provide it; availability depends on the Linux environment and may require a network-configured speech provider. This project does not bundle an offline Linux recognizer. Other platforms do not support voice commands.

## Run locally

1. Open a terminal in the project folder.
2. Go to the frontend app directory: `cd frontend`
3. Install dependencies if needed: `npm install`
4. Start the app: `npm start`

## Automated tests

Run the automated unit tests from the `frontend/` directory with `npm test`. The suite uses Node's built-in test runner and covers voice-command parsing and the standalone file helpers. PDF rendering, Electron UI behavior, microphone recognition, and read-aloud still need manual/live testing in the app.

## Project structure

- `frontend/src/main/` — Electron bootstrap and isolated preload bridge
- `frontend/src/main/utils/` — Small main-process utility modules
- `frontend/src/renderer/` — App markup, styling, PDF rendering, search, and voice command logic (`voice-commands.mjs` is covered by unit tests)
- `frontend/src/platform/` — Windows System.Speech recognizer script
- `frontend/package.json` — Electron app scripts, dependencies, and packaging configuration
- `frontend/viewer/` and `viewer/` — Empty PDF.js viewer placeholders; the app uses `pdfjs-dist` from npm instead

`frontend/src/main/utils/backend.js`, `frontend/src/main/utils/filemanager.js`, and `frontend/src/renderer/pdf.js` are standalone helpers and are not currently imported by the app.
