// ASIK — backup/restore/reset storage nyata (tanpa secret).
import { describe, it, expect } from 'vitest'
import { buildBackupPayload, validateBackupText, applyBackup, resetAllData, safeKeys, BACKUP_FILE_VERSION } from './asikBackup'

const mem = (seed = {}) => {
  const m = { ...seed }
  return {
    get: (k, d = null) => (k in m ? m[k] : d),
    set: (k, v) => { m[k] = v; return true },
    remove: (k) => { delete m[k] },
    getAll: () => ({ ...m }),
    _m: m,
  }
}

describe('asikBackup — Backup / Restore / Reset nyata', () => {
  it('safeKeys mengecualikan secret tapi memuat data biasa', () => {
    const all = { bku_data: {}, ai_cfg_v1: { key: 'x' }, password_v1: 'p', data_sekolah: {}, auth: true }
    expect(safeKeys(all).sort()).toEqual(['auth', 'bku_data', 'data_sekolah'])
  })

  it('buildBackupPayload berstempel ASIK + jumlah key, tanpa secret', () => {
    const p = buildBackupPayload(mem({ bku_data: { a: 1 }, spj_bos_terpadu_ai_cfg_v1: { k: 'RAHASIA' }, data_sekolah: { n: 'X' } }).getAll())
    expect(p.app).toBe('ASIK')
    expect(p.kind).toBe('storage-backup')
    expect(p.backupFileVersion).toBe(BACKUP_FILE_VERSION)
    expect(p.keyCount).toBe(2)
    expect(JSON.stringify(p)).not.toContain('RAHASIA')
    expect(p.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('validateBackupText: menerima payload sah', () => {
    const text = JSON.stringify(buildBackupPayload({ bku_data: { t: [] }, notes: [1, 2] }))
    const r = validateBackupText(text)
    expect(r.ok).toBe(true)
    expect(r.keys.sort()).toEqual(['bku_data', 'notes'])
  })

  it('validateBackupText: menolak bukan JSON / bukan backup / kosong / bersecret', () => {
    expect(validateBackupText('bukan json').ok).toBe(false)
    expect(validateBackupText(JSON.stringify({ foo: 1 })).ok).toBe(false)
    expect(validateBackupText(JSON.stringify({ kind: 'storage-backup', data: {} })).ok).toBe(false)
    const leak = JSON.stringify({ kind: 'storage-backup', data: { bku_data: {}, ai_api_key: 'x' } })
    const r = validateBackupText(leak)
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('sensitif')
  })

  it('roundtrip: backup → validate → apply (key lain tidak hilang)', () => {
    const src = mem({ bku_data: { transactions: [1, 2, 3] }, data_sekolah: { n: 'SMA X' }, notes: ['a'] })
    const text = JSON.stringify(buildBackupPayload(src.getAll()))

    const dst = mem({ bku_data: null, other_key: 'tetap' })
    const check = validateBackupText(text)
    expect(check.ok).toBe(true)
    const result = applyBackup(check.payload, dst)

    expect(result).toEqual({ written: 3, failedKeys: [] })
    expect(dst._m.bku_data).toEqual({ transactions: [1, 2, 3] })
    expect(dst._m.data_sekolah).toEqual({ n: 'SMA X' })
    expect(dst._m.other_key).toBe('tetap') // non-destructive
  })

  it('applyBackup tidak pernah menulis key secret walau lolos validasi manual', () => {
    const dst = mem({})
    const result = applyBackup({ data: { bku_data: {}, ai_api_key: 'LEAK' } }, dst)
    expect(result).toEqual({ written: 1, failedKeys: [] })
    expect(dst._m.ai_api_key).toBeUndefined()
  })

  it('resetAllData menghapus data tapi mempertahankan login', () => {
    const h = mem({ auth: true, auth_user: { name: 'Operator' }, bku_data: {}, data_sekolah: {}, dokumen_lpj: {}, asik_meetings: [{ id: 'm1' }], asik_honor: { periods: {} }, asik_transpor: [], asik_rkas12: { pagu: 1 } })
    const r = resetAllData(h)
    expect(r.removed).toBe(7)
    expect(r.kept.sort()).toEqual(['auth', 'auth_user'])
    expect(h._m.auth).toBe(true)
    expect(h._m.auth_user).toEqual({ name: 'Operator' })
    expect(h._m.bku_data).toBeUndefined()
    expect(h._m.dokumen_lpj).toBeUndefined()
    expect(h._m.asik_meetings).toBeUndefined()
    expect(h._m.asik_honor).toBeUndefined()
    expect(h._m.asik_transpor).toBeUndefined()
    expect(h._m.asik_rkas12).toBeUndefined()
  })

  it('melaporkan key yang gagal ditulis saat restore', () => {
    const helper = { set: (key) => key !== 'notes' }
    const result = applyBackup({ data: { bku_data: [], notes: [] } }, helper)
    expect(result).toEqual({ written: 1, failedKeys: ['notes'] })
  })

  it('melaporkan key yang gagal dihapus saat reset', () => {
    const values = { bku_data: [], asik_meetings: [] }
    const helper = {
      getAll: () => ({ ...values }),
      remove: (key) => { if (key !== 'asik_meetings') delete values[key] },
    }
    const result = resetAllData(helper)
    expect(result.failedKeys).toEqual(['asik_meetings'])
    expect(result.removedKeys).toEqual(['bku_data', 'asik_honor', 'asik_transpor', 'asik_rkas12'])
  })
})
