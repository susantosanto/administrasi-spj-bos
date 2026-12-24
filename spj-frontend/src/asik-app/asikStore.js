// ASIK — Langkah 5b: satu store AsikAppState v1 + StorageAdapter (read-only migrasi + non-destructive).
// Additive; TIDAK rewire app penuh; TIDAK ubah asik-core; TIDAK hapus key `spj_*`/`spj_bos_terpadu_v3`.
import {
  ASIK_STORAGE_KEY, loadAsikState, saveAsikState, spjAdapter, migrateSpjjf, migrateSpjMultiKey,
  memoryAdapter, localStorageAdapter,
} from '../asik-core/index'

export { memoryAdapter, localStorageAdapter, ASIK_STORAGE_KEY }

export function createAsikStore(adapter, opts = {}) {
  const key = opts.key || ASIK_STORAGE_KEY
  return {
    adapter,
    key,
    // read-only: sumber apa pun → AsikAppState v1 (ASIK key → spjjf → my-app spj_*); non-destructive
    load() { return loadAsikState(adapter, { key }) },
    // versioned save non-destructive (tidak hapus key lama); `_diskSavedAt`
    save(state) { return saveAsikState(adapter, state, { key }) },
    // migrasi read-only (tidak menulis); spjjf blob
    migrateSpjjf(appState) { return migrateSpjjf(appState) },
    // migrasi read-only my-app spj_*
    migrateSpj(keys, prefix = 'spj_') {
      const get = (k) => { const raw = adapter.getItem(k.startsWith(prefix) ? k : prefix + k); if (raw == null) return null; try { return JSON.parse(raw) } catch { return raw } }
      return migrateSpjMultiKey(get, keys)
    },
  }
}

// adapter dari my-app storageHelper (prefix `spj_`, JSON) + keys mentah `spj_*`
export function spjStore(helper, keys, opts = {}) { return createAsikStore(spjAdapter(helper, keys), opts) }
