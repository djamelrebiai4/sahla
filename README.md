# Sahla local mirror

A freshly downloaded mirror of the Sahla web application.

## Run locally

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173/`.

## Refresh data

```bash
node scripts/refresh-offline.mjs
```

The refresh script downloads public API payloads and audio files, then rewrites encrypted payloads for local `/media/` URLs.
