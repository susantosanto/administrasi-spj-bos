/**
 * storageHelper.test.js — kontrak key & kompatibilitas sesi lama.
 *
 * Penting sejak konsolidasi auth: dulu `spj_auth` ditulis mentah sebagai
 * string "true"; sekarang lewat storageHelper.set('auth', true).
 * JSON.stringify(true) === 'true' → key & nilai di localStorage identik,
 * sehingga sesi pengguna lama tetap dianggap login.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import storageHelper from '../storageHelper'

function makeStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    key: (i) => [...store.keys()][i] ?? null,
    get length() { return store.size },
    _store: store,
  }
}

beforeEach(() => {
  globalThis.localStorage = makeStorage()
})

describe('prefix & bentuk penyimpanan', () => {
  it('menulis dengan prefix spj_ dan mem-parse JSON saat dibaca', () => {
    storageHelper.set('data_sekolah', { nama: 'SDN 1' })
    expect(globalThis.localStorage._store.get('spj_data_sekolah')).toBe(JSON.stringify({ nama: 'SDN 1' }))
    expect(storageHelper.get('data_sekolah')).toEqual({ nama: 'SDN 1' })
  })

  it('memberi default saat key belum ada', () => {
    expect(storageHelper.get('bku_data', null)).toBe(null)
    expect(storageHelper.get('auth_user', {})).toEqual({})
  })

  it('tidak menghasilkan prefix ganda', () => {
    storageHelper.set('ruang_lokal', { r1: 1 })
    expect(globalThis.localStorage._store.has('spj_spj_ruang_lokal')).toBe(false)
  })
})

describe('kompatibilitas sesi auth lama', () => {
  it('set(auth,true) menyimpan string "true" — sama seperti penulis lama', () => {
    storageHelper.set('auth', true)
    expect(globalThis.localStorage._store.get('spj_auth')).toBe('true')
    expect(storageHelper.get('auth')).toBe(true)
  })

  it('membaca sesi yang ditulis mentah oleh versi lama', () => {
    globalThis.localStorage._store.set('spj_auth', 'true') // ditulis via localStorage langsung
    expect(storageHelper.get('auth')).toBe(true)
  })

  it('logout bersih = get(auth) bukan true', () => {
    storageHelper.set('auth', true)
    storageHelper.remove('auth')
    expect(storageHelper.get('auth')).toBe(null)
  })

  it('nilai bukan-JSON tidak melempar, jatuh ke default', () => {
    globalThis.localStorage._store.set('spj_notes', 'bukan json')
    expect(storageHelper.get('notes', [])).toEqual([])
  })
})
