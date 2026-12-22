# Sahla local mirror

A freshly downloaded mirror of the Sahla web application.

## Run locally

```bash
node scripts/dev-server.mjs
```

Open `http://127.0.0.1:4173/`.

The local development server proxies `/api/ai/chat` and `/api/ai/chat/status`
through the server instead of calling Railway directly from the browser. Set
`SAHLA_AI_BACKEND_URL` to use another AI backend.

For Vercel deployment, the same routes are provided by the serverless functions
in `api/ai/`. Configure `SAHLA_AI_BACKEND_URL` in Vercel if the backend URL
changes.

## Refresh data

```bash
node scripts/refresh-offline.mjs
```

The refresh script downloads public API payloads and audio files, then rewrites
encrypted payloads for local `/media/` URLs. Static mirrored payloads are stored
in `data/` because Vercel reserves `api/` for serverless functions.
