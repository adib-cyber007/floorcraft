# FloorCraft Workspace Guide

## Frontend App (run inside `app/`)
- Install dependencies: `npm install`
- Development server: `npm run dev`
- Typecheck: `npm run typecheck`
- Unit tests (Vitest): `npm test`
- Production build: `npm run build`
- Preview production build: `npm run preview`

## Collaboration & SQLite Server (run inside `server/`)
- Install dependencies: `npm install`
- Start REST + WebSocket server (default `http://127.0.0.1:4175`): `npm start`
- Server tests: `npm test`

## Craft Anything Verification (run from workspace root)
- Persistent Clean-Room MCP driver: `python tools/study_mcp.py <batch.json>`
- Portable CLI binary: `tools/craft-anything/craft-anything-0.7.0-windows-x64-portable/craft-anything-cli.exe`
- Study evidence ledger & report: `study/investigation.cany/` and `study/report.md`
