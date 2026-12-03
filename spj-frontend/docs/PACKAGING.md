# ASIK — Packaging Fase 5: **Vercel/web + Electron**

Shared Vite build (`npm run build` → `dist/`). Basis `administrasi-spj-bos` + `asik-core`. **Belum di-deploy** di dokumen ini.

## A. Vercel / Web
- `vercel.json` + `spj-frontend`. Build `npm run build`, output `dist`.
- **Serverless `api/*`**:
  - `api/[...path].js` — **`/api/*` AI proxy**; **kunci AI server-side** `GROQ_API_KEY`/`CEREBRAS_API_KEY`/`GEMINI_API_KEY` (**tanpa `VITE_`**); CORS; hanya POST.
  - `api/db.js` — **`/api/db`** kontrak `DiskSyncAdapter`. **CATATAN Vercel FS ephemeral/read-only** → persistensi nyata pakai external store (Vercel KV/Blob/Postgres); atau mode web offline `localStorage`. `ASIK_DATA_DIR`.
  - `api/sec-meta.js` — **`/api/sec-meta`** vault meta. Sama catatan FS.
- **Offline**: app statis + offline vendor; localStorage; vault; `/api/db` opsional. CSP/secure context.
- **Kunci AI tidak di frontend.**

## B. Electron (desktop offline, mengganti PowerShell `spjjf`)
- `electron/main.cjs` + `electron/preload.cjs` + `electron-builder.yml`. `npm i -D electron electron-builder`.
- `"main": "electron/main.cjs"`, `npm run build && electron .`.
- **Local server** `127.0.0.1` random port serve `dist` + **`/api/db` + `/api/sec-meta`** (kontrak sama). `file://` diblokir.
- **Disk nyata** `userData/data_lokal` + `ASIK_DATA_DIR`; **atomic `.bak`**; `asik_appstate_v1.json`; `vault_meta_spj_bos.json`. (Pengganti `server_spj_bos.ps1`.)
- `contextIsolation`, `nodeIntegration:false`, `sandbox`, **`safeStorage`** IPC `sec:encrypt/sec:decrypt` (tidak expose Node ke renderer). **app://**.
- **Offline vendor** dibundel (tidak CDN runtime). **Kunci AI server-side**.

## C. Kontrak disk sync (keduanya)
`GET /api/db → bytes|{"exists":false}`; `POST /api/db` atomic+`.bak`→`{ok,bytes,savedAt}`. `GET /api/sec-meta`; `POST`. `_diskSavedAt`. `__encrypted` passthrough (server tidak lihat plaintext). Disk↔localStorage reconcile = implementasi app.

## D. CI
`.github/workflows/ci.yml`: `npm ci`, `npm test`, `npm run build`, `node --check`, **no client AI key leak**.

## E. `.gitignore`
secret (`.env*`,`.env.save*`,`*.pem`,`*.key`,`secrets/`), `backups/`, `*.bak.json`, `*.tmp`, `data_lokal/`, `vault_meta_spj_bos.json`, `dist`, `node_modules`, `.vercel`, `release/`. **Jangan commit backup/secret.** `.env.example` aman.
**Data nyata:** `asik-core` default bersih; my-app `mockData.js` & spjjf seed nyata **belum dilepas** (perlu wiring eksplisit; lihat Fase 6).
