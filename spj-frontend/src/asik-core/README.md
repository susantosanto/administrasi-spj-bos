# `asik-core` — ASIK (Administrasi Bukti Fisik) kontrak inti

Paket additive; **tidak merewire app penuh**. Basis `administrasi-spj-bos`. Target **ASIK**.

## Modul
- `schema.ts` — `AsikAppState v1`, tipe, `PAPER_SIZES`, `kategori/jenis/rowType`, `Evidence*`, `Audit*`, kunci.
- `sanitize.ts` — `getDefaultState`, `sanitizeState` + sub-sanitizer; invariants; **default tanpa data nyata/secret**.
- `helpers.ts` — `parseIdNumber`, `normDateIso`, terbilang.
- `storage.ts` — `StorageAdapter`, `memory/localStorage`, `loadAsikState`, `saveAsikState`; read-only migration; non-destructive; vault-aware.
- `migrate.ts` — `migrateSpjjf`, `migrateBackupV4`, `migrateSpjMultiKey`, `fromUnknown`; **scrub secret**; `migratedFrom`.
- `conflict.ts` — `rev`/`updatedAt` LWW + manual; **no silent financial merge**.
- `document.ts` — `DocumentPackage`, `DOC_CATALOG` (18 LPJ ∪ paket SPJ), `PAPER_DIMENSIONS`, `buildKopHtml`, `terbilangRp`, `getKepala…/getBendahara…/getNotulis…`, `buildDocumentPackage`. (snapshot test)
- `bukti-fisik.ts` — **Bukti Fisik**: `DOKUMEN_KELENGKAPAN` 12/5, `kelengkapanReport`, arsip+retention, `laporanBuktiKurang`, **`auditBnu`**, audit trail, `setEvidenceStatus`.
- `vault.ts` — **AES-256-GCM + PBKDF2-SHA256 150k**, DEK 32B, salt16/iv12, `__encrypted`, `__spjVaultBackup`, `SEC_META_KEY`, `scrubSensitive`, `isSecureCryptoAvailable`.
- `backup.ts` — **backup `version:4`**, `exportBackupV4`, `parseBackup`.
- `disk.ts` — `DiskSyncAdapter`, `/api/db`, `/api/sec-meta`, atomic `.bak`, `_diskSavedAt`, `ASIK_DATA_DIR`, offline vendor.
- `ai.ts` — **kunci AI server-side**, `/api/*` proxy, `stripAiKeys`, `keyServerSide`, **fitur AI tetap**.

## Kompatibilitas
`spj_*` my-app; `spj_bos_terpadu_v3` spjjf; backup `version:4`; vault; `SCHEMA_VERSION` my-app tetap. Control Plane ASIK `SYNC_KEYS` metadata-only (dilewati dulu).

## Test
`vitest`; snapshot; **129 lulus** + app. (Fase 0–5; Fase 6 docs/hygiene.)

## Keamanan
Tidak ada secret di default; `.gitignore`; `scrubSensitive`; `stripAiKeys`; kunci AI server; `.env.example` tanpa nilai; `file://` diblokir; secure context. **Jangan commit backup/secret.**
