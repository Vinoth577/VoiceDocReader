# Agent Guide

- Active app: `frontend/` (Electron); there is no backend service.
- Main process and IPC: `frontend/src/main/`; renderer and PDF/voice UI: `frontend/src/renderer/`.
- Keep `contextIsolation` enabled and expose renderer capabilities only through the narrow preload API.
- Voice parsing lives in `frontend/src/renderer/voice-commands.mjs`; keep parser changes covered by tests.
- Run automated tests from `frontend/` with `npm test` (`npm.cmd test` in PowerShell if needed).
- Do not launch the app or perform manual/live voice tests unless requested; those are user-run.
- Avoid editing generated `node_modules/` or `dist/` contents.
