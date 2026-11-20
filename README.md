# VoiceDoc Reader

VoiceDoc Reader is a lightweight Electron desktop app for opening PDF files, browsing pages, adjusting zoom, and listening to the current page using browser speech synthesis.

## Features

- Open a PDF from the local machine
- View pages in the app window
- Move between pages
- Navigate by voice: say "next page", "previous page", or "go to page 5"
- Zoom in and out
- Read the current page aloud

## Voice navigation

On Windows, open a PDF, select **Voice**, then say **"next page"**, **"previous page"**, or **"go to page 5"** (replace 5 with the page you want). Recognition uses the English speech recognizer installed with Windows and processes commands locally. Press **Voice** again for each command. Windows must have an English speech recognizer and a working microphone available.

## Run locally

1. Open PowerShell in the project folder.
2. Go to the frontend app directory:
   `cd frontend`
3. Install dependencies if needed:
   `npm install`
4. Start the app:
   `npm start`

Windows voice navigation needs an English speech recognizer installed in Windows and microphone access enabled for desktop apps. The app uses that recognizer locally; it does not send audio to an online service.

## Project structure

- `frontend/main.js` – Electron app bootstrap and PDF file dialog
- `frontend/preload.js` – Safe bridge for renderer-to-main communication
- `frontend/index.html` – App layout
- `frontend/style.css` – Unified styling
- `frontend/renderer.js` – PDF rendering and voice controls
