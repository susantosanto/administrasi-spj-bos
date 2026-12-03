// ASIK — StorageAdapter (Fase 1; additive, tidak menyentuh app; reversible)
// Versioned store + migrasi read-only. Tidak menghapus data lama. Tidak menulis key legacy.
import {
  ASIK_STORAGE_KEY, STORAGE_KEY, SEC_META_KEY, type AsikAppStateV1,
} from './schema'
import { sanitizeState, getDefaultState } from './sanitize'
import { migrateSpjMultiKey, migrateSpjjf, type KeyGetter } from './migrate'

export interface StorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  keys(): string[]
}

// In-memory (test / SSR / fallback)
export function memoryAdapter(seed: Record<string, string> = {}): StorageAdapter {
  const m = new Map<string, string>(Object.entries(seed))
  return {
    getItem: k => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k, v) => { m.set(k, v) },
    removeItem: k => { m.delete(k) },
    keys: () => [...m.keys()],
  }
}

// localStorage (browser). `ls` dapat di-inject untuk test.
export function localStorageAdapter(ls: { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void; key(i: number): string | null; readonly length: number }): StorageAdapter {
  return {
    getItem: k => ls.getItem(k),
    setItem: (k, v) => ls.setItem(k, v),
    removeItem: k => ls.removeItem(k),
    keys: () => { const out: string[] = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k) out.push(k) } return out },
  }
}

function readJson(adapter: StorageAdapter, key: string): unknown {
  try { const raw = adapter.getItem(key); return raw ? JSON.parse(raw) : null } catch { return null }
}

// Vault terkunci / ciphertext → jangan bocor; kembalikan default (vault menangani dekripsi)
function isVaultLocked(adapter: StorageAdapter): boolean {
  const meta = readJson(adapter, SEC_META_KEY) as { enabled?: boolean } | null
  return !!meta?.enabled
}

export interface LoadOptions { key?: string; legacySpjPrefix?: boolean }

// Read-only: sumber mana saja → AsikAppState v1. Urutan: ASIK key → spjjf key → my `spj_*`.
export function loadAsikState(adapter: StorageAdapter, opts: LoadOptions = {}): AsikAppStateV1 {
  const key = opts.key ?? ASIK_STORAGE_KEY
  try {
    if (isVaultLocked(adapter)) return getDefaultState()
    // 1) sudah ASIK v1
    const own = readJson(adapter, key)
    if (own && typeof own === 'object') {
      const o = own as Record<string, unknown>
      if (o.__encrypted === true) return getDefaultState()
      return sanitizeState(o)
    }
    // 2) spjjf blob
    const spjjf = readJson(adapter, STORAGE_KEY)
    if (spjjf && typeof spjjf === 'object') return migrateSpjjf(spjjf)
    // 3) my multi-key spj_*
    if (opts.legacySpjPrefix !== false) {
      const keys = adapter.keys().filter(k => k.startsWith('spj_'))
      if (keys.length > 0) {
        const get: KeyGetter = k => readJson(adapter, k) ?? adapter.getItem(k)
        return migrateSpjMultiKey(get, keys)
      }
    }
    return getDefaultState()
  } catch { return getDefaultState() }
}

// Tulis versioned ASIK key. NON-destructive: tidak hapus key lama. Set _diskSavedAt.
export function saveAsikState(adapter: StorageAdapter, state: AsikAppStateV1, opts: { key?: string } = {}): AsikAppStateV1 {
  const key = opts.key ?? ASIK_STORAGE_KEY
  const clean = sanitizeState({ ...state, _diskSavedAt: Date.now(), updatedAt: new Date().toISOString() })
  adapter.setItem(key, JSON.stringify(clean))
  return clean
}
