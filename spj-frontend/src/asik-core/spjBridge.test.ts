import { describe, it, expect } from 'vitest'
import { spjAdapter, loadAsikFromSpj, saveAsikToSpj, type SpjHelperLike } from './index'

function makeHelper(seed: Record<string, unknown> = {}): SpjHelperLike & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>(Object.entries(seed))
  return {
    store,
    get: (k, d = null) => (store.has(k) ? store.get(k) : d),
    set: (k, v) => { store.set(k, v); return true },
    remove: (k) => { store.delete(k) },
  }
}

describe('Fase 7 spjBridge', () => {
  it('spj_ prefix + JSON', () => {
    const h = makeHelper({ data_sekolah: { sekolah: 'SD X' } })
    const a = spjAdapter(h, ['spj_data_sekolah'])
    expect(a.getItem('spj_data_sekolah')).toBe(JSON.stringify({ sekolah: 'SD X' }))
    a.setItem('spj_kertas', JSON.stringify('A4')); expect(h.store.get('kertas')).toBe('A4')
    a.removeItem('spj_kertas'); expect(h.store.has('kertas')).toBe(false)
  })
  it('loadAsikFromSpj read-only non-destructive', () => {
    const h = makeHelper({ data_sekolah: { sekolah: 'SD Y' }, kertas: 'A4', auth: true, cp_api: { token: 'x' } })
    const keys = ['spj_data_sekolah', 'spj_kertas', 'spj_auth', 'spj_cp_api']
    const s = loadAsikFromSpj(h, keys)
    expect(s.school.sekolah).toBe('SD Y'); expect(s.paperSize).toBe('A4'); expect(h.store.size).toBe(4); expect(JSON.stringify(s)).not.toContain('"token"')
  })
  it('saveAsikToSpj versioned, tidak hapus spj_*', () => {
    const h = makeHelper({ data_sekolah: { sekolah: 'Z' } })
    const saved = saveAsikToSpj(h, loadAsikFromSpj(h, ['spj_data_sekolah']), ['spj_data_sekolah'])
    expect(saved.version).toBe(1); expect(h.store.has('data_sekolah')).toBe(true); expect(h.store.has('asik_appstate_v1')).toBe(true)
  })
})
