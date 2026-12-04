import { describe, it, expect } from 'vitest'
import { createAsikStore, spjStore, memoryAdapter, ASIK_STORAGE_KEY } from './asikStore'

describe('Langkah 5b satu store AsikAppState v1 + StorageAdapter', () => {
  it('load/save versioned non-destructive', () => {
    const a = memoryAdapter()
    const store = createAsikStore(a)
    expect(store.load().version).toBe(1); expect(store.load().schema).toBe('asik.appstate')
    const saved = store.save({ ...store.load(), school: { sekolah: 'SD ASIK' } })
    expect(saved.version).toBe(1); expect(typeof saved._diskSavedAt).toBe('number'); expect(saved.school.sekolah).toBe('SD ASIK')
    expect(a.getItem(ASIK_STORAGE_KEY)).toBeTruthy(); expect(store.load().school.sekolah).toBe('SD ASIK')
  })
  it('fallback spjjf + read-only non-destructive', () => {
    const a = memoryAdapter({ spj_bos_terpadu_v3: JSON.stringify({ school: { sekolah: 'SPJJF' } }) })
    const store = createAsikStore(a)
    expect(store.load().school.sekolah).toBe('SPJJF'); expect(a.getItem('spj_bos_terpadu_v3')).toBeTruthy()
  })
  it('migrateSpjjf + migrateSpj read-only', () => {
    const a = memoryAdapter(); const store = createAsikStore(a)
    expect(store.migrateSpjjf({ school: { sekolah: 'X' } }).school.sekolah).toBe('X')
    const b = memoryAdapter({ spj_data_sekolah: JSON.stringify({ sekolah: 'MINE' }) })
    expect(createAsikStore(b).migrateSpj(['spj_data_sekolah']).school.sekolah).toBe('MINE'); expect(b.getItem('spj_data_sekolah')).toBeTruthy()
  })
  it('spjStore from my-app helper', () => {
    const storeMap = new Map([['spj_data_sekolah', JSON.stringify({ sekolah: 'SD SPJ' })]])
    const helper = { get: (k, d = null) => { const raw = storeMap.get('spj_' + k); if (!raw) return d; try { return JSON.parse(raw) } catch { return raw } }, set: () => true, remove: () => {} }
    const s = spjStore(helper, ['spj_data_sekolah'])
    expect(s.load().school.sekolah).toBe('SD SPJ'); expect(storeMap.size).toBe(1)
  })
})
