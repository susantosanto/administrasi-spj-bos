// ASIK — Fase 7: bridge my-app storageHelper (prefix `spj_`, JSON) → asik-core StorageAdapter.
// Rewire aman: read-only migrasi + versioned save; TIDAK menghapus key `spj_*`; tidak menyentuh app runtime.
import { type StorageAdapter } from './storage'
import { loadAsikState, saveAsikState } from './storage'
import { type AsikAppStateV1 } from './schema'

export const SPJ_PREFIX = 'spj_'

export interface SpjHelperLike {
  get(key: string, defaultValue?: unknown): unknown
  set(key: string, value: unknown): boolean
  remove(key: string): void
}

// keys: daftar key storage mentah termasuk prefix `spj_` (mis. dari localStorage / storageAdapter keys)
export function spjAdapter(helper: SpjHelperLike, keys: string[] = [], prefix: string = SPJ_PREFIX): StorageAdapter {
  const strip = (k: string) => (k.startsWith(prefix) ? k.slice(prefix.length) : k)
  const rawKey = (k: string) => (k.startsWith(prefix) ? k : prefix + k)
  return {
    getItem(k) {
      const v = helper.get(strip(rawKey(k)))
      if (v === null || v === undefined) return null
      return typeof v === 'string' ? v : JSON.stringify(v)
    },
    setItem(k, v) { try { helper.set(strip(rawKey(k)), JSON.parse(v)) } catch { helper.set(strip(rawKey(k)), v) } },
    removeItem(k) { helper.remove(strip(rawKey(k))) },
    keys() { return keys.length > 0 ? keys : keysFromHelper(helper, prefix) },
  }
}

function keysFromHelper(helper: SpjHelperLike & { keys?: () => string[] }, prefix: string): string[] {
  if (typeof helper.keys === 'function') return helper.keys()
  return []
}

// Load AsikAppState dari my-app storage (read-only; non-destructive)
export function loadAsikFromSpj(helper: SpjHelperLike, keys: string[]): AsikAppStateV1 {
  return loadAsikState(spjAdapter(helper, keys))
}

// Simpan AsikAppState versioned (tidak hapus key `spj_*` lama)
export function saveAsikToSpj(helper: SpjHelperLike, state: AsikAppStateV1, keys: string[] = [], targetKey = 'asik_appstate_v1'): AsikAppStateV1 {
  return saveAsikState(spjAdapter(helper, keys), state, { key: targetKey })
}
