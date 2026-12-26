/**
 * fotoStore.test.js — konsolidasi penyimpanan foto + migrasi key lama.
 *
 * Menjaga dua hal yang dulu bocor:
 *  1) data dengan key LAMA tanpa prefix `spj_` tetap terbaca dan dipindah
 *     sekali ke key berprefix (ikut backup/restore storageHelper);
 *  2) key yang sudah berprefix tidak digandakan jadi `spj_spj_...`.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { loadJson, saveJson } from '../fotoStore'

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

describe('loadJson', () => {
  it('memberi fallback saat key kosong', () => {
    expect(loadJson('personel_photos')).toEqual({})
    expect(loadJson('personel_photos', { a: 1 })).toEqual({ a: 1 })
  })

  it('migrasi data lama tanpa prefix ke key berprefix spj_', () => {
    const store = globalThis.localStorage._store
    store.set('personel_photos', JSON.stringify({ guru: { dataUrl: 'x' } }))

    expect(loadJson('personel_photos')).toEqual({ guru: { dataUrl: 'x' } })
    // Setelah migrasi: hanya key berprefix yang tersisa.
    expect(store.has('personel_photos')).toBe(false)
    expect(JSON.parse(store.get('spj_personel_photos'))).toEqual({ guru: { dataUrl: 'x' } })
  })

  it('migrasi cukup sekali — baca ulang memakai key baru', () => {
    const store = globalThis.localStorage._store
    store.set('ruangan_photos', JSON.stringify({ rapat: 1 }))
    loadJson('ruangan_photos')
    // Ubah hanya salinan berprefix; loader harus membaca yang itu.
    store.set('spj_ruangan_photos', JSON.stringify({ rapat: 2 }))
    expect(loadJson('ruangan_photos')).toEqual({ rapat: 2 })
  })

  it('data lama yang rusak tidak melempar', () => {
    globalThis.localStorage._store.set('barang_photos', '{bukan json')
    expect(loadJson('barang_photos')).toEqual({})
  })

  it('key yang sudah berprefix tidak digandakan', () => {
    const store = globalThis.localStorage._store
    store.set('spj_ruang_lokal', JSON.stringify({ r1: { umum: 1 } }))
    expect(loadJson('ruang_lokal')).toEqual({ r1: { umum: 1 } })
    expect(store.has('spj_spj_ruang_lokal')).toBe(false)
  })
})

describe('saveJson', () => {
  it('menulis lewat storageHelper (prefix spj_) dan terbaca kembali', () => {
    saveJson('personel_photos', { guru: { dataUrl: 'y' } })
    expect(globalThis.localStorage._store.get('spj_personel_photos'))
      .toBe(JSON.stringify({ guru: { dataUrl: 'y' } }))
    expect(loadJson('personel_photos')).toEqual({ guru: { dataUrl: 'y' } })
  })
})
