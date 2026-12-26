// ASIK — Fase 4: disk sync adapter + `/api/db` + `/api/sec-meta` contract (additive; server di Fase 5)
// Mirror spjjf server_spj_bos.ps1 + administrasi-spj-bos; atomik `.bak`; `_diskSavedAt`. Tidak menulis sendiri di sini.
import { type VaultMeta } from './vault'

export const DB_ENDPOINT = '/api/db'
export const SEC_META_ENDPOINT = '/api/sec-meta'
export const DB_REL_PATH = 'data_lokal/database_spj_bos.json'      // kompat spjjf
export const DB_BAK_REL_PATH = 'data_lokal/database_spj_bos.bak.json'
export const ASIK_DB_REL_PATH = 'data_lokal/asik_appstate_v1.json'
export const VAULT_META_REL_PATH = 'data_lokal/vault_meta_spj_bos.json'

export interface DiskSyncAdapter {
  load(): Promise<string | null>          // GET → bytes atau null (`{"exists":false}`)
  save(data: string): Promise<{ ok: boolean; bytes?: number; savedAt?: string }> // POST atomic + `.bak`
  loadSecMeta(): Promise<VaultMeta | null>
  saveSecMeta(meta: VaultMeta): Promise<{ ok: boolean }>
}

// HTTP impl (Vercel serverless / Electron / PowerShell kompatibel; endpoint kontrak sama)
export function createHttpDiskSync(baseUrl = '', fetchImpl: typeof fetch = fetch): DiskSyncAdapter {
  return {
    async load() { const r = await fetchImpl(baseUrl + DB_ENDPOINT); if (!r.ok) return null; const t = await r.text(); if (!t || t === '{"exists":false}') return null; return t },
    async save(data) { const r = await fetchImpl(baseUrl + DB_ENDPOINT, { method: 'POST', body: data, headers: { 'Content-Type': 'application/json' } }); return r.json().catch(() => ({ ok: r.ok })) },
    async loadSecMeta() { try { const r = await fetchImpl(baseUrl + SEC_META_ENDPOINT); if (!r.ok) return null; const j = await r.json(); return j && j.exists !== false ? (j as VaultMeta) : null } catch { return null } },
    async saveSecMeta(meta) { const r = await fetchImpl(baseUrl + SEC_META_ENDPOINT, { method: 'POST', body: JSON.stringify(meta), headers: { 'Content-Type': 'application/json' } }); return r.json().catch(() => ({ ok: r.ok })) },
  }
}

// Atomic write semantics (referensi server Fase 5): tulis tmp → backup existing → rename; `.bak`.
export interface AtomicWrite { tmpPath: string; backupPath: string; targetPath: string }
export function atomicPaths(targetPath: string): AtomicWrite {
  return { tmpPath: targetPath + '.tmp', backupPath: targetPath.replace(/\.json$/, '') + '.bak.json', targetPath }
}

// `_diskSavedAt`
export function stampDiskSaved<T extends Record<string, unknown>>(obj: T, at: number = Date.now()): T { return { ...obj, _diskSavedAt: at } }

// Offline vendor (mirror spjjf Unduh_Library_Offline): lib dibundel (npm) / vendor; tidak CDN runtime saat ASIK final
export const OFFLINE_VENDOR_LIBS = ['tailwindcss', 'xlsx', 'exceljs', 'pdfjs-dist', 'fontawesome', 'tesseract.js'] as const
