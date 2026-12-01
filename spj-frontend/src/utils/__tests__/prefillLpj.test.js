/**
 * prefillLpj.test.js — pagar regresi alur BKU → Dokumen LPJ (DoD roadmap).
 *
 * Menjaga kontrak `bangunPrefillLpj` yang dipakai DUA pintu masuk (halaman LPJ
 * dan sidebar BKU): bentuk hasil stabil, comingSoon tidak pernah jadi sub
 * terpilih, tanggal dinormalisasi ISO, dan fungsi tetap murni (tidak mengubah
 * objek masukan). Yang TIDAK diuji di sini: hasil render template (butuh DOM).
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { bangunPrefillLpj } from '../prefillLpj'

function makeStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    key: (i) => [...store.keys()][i] ?? null,
    get length() { return store.size },
  }
}

beforeEach(() => {
  globalThis.localStorage = makeStorage()
})

const CARD_MAMIN = {
  id: 'mamin',
  nama: 'Makan Minum',
  subKategori: [
    { id: 'rapat', label: 'Rapat' },
    { id: 'kegiatan', label: 'Kegiatan' },
  ],
}

const CARD_HONOR_COMINGSOON = {
  id: 'honor',
  nama: 'Honorarium',
  subKategori: [
    { id: 'belakang', label: 'Nanti', comingSoon: true },
    { id: 'depan', label: 'Sekarang' },
  ],
}

describe('bangunPrefillLpj — bentuk hasil', () => {
  it('selalu mengembalikan kontrak lengkap dengan array', () => {
    const hasil = bangunPrefillLpj({ card: CARD_MAMIN, bku: null, menu: 'mamin' })
    expect(Object.keys(hasil).sort()).toEqual(
      ['diisi', 'dilewati', 'sppdTambahan', 'subPilih', 'tambahan', 'tertimpa'].sort(),
    )
    expect(Array.isArray(hasil.diisi)).toBe(true)
    expect(Array.isArray(hasil.dilewati)).toBe(true)
    expect(Array.isArray(hasil.tertimpa)).toBe(true)
  })

  it('baris BKU kosong tidak melempar dan tidak mengarang pejabat', () => {
    const hasil = bangunPrefillLpj({ card: CARD_MAMIN, bku: {}, menu: 'mamin' })
    expect(hasil.tambahan.kunciPejabat).toBeInstanceOf(Object)
    expect(hasil.tambahan.namaPenandatangan || '').toBe('')
  })
})

describe('bangunPrefillLpj — pemilih sub', () => {
  it('melompati sub comingSoon (P2: comingSoon tidak boleh muncul sama sekali)', () => {
    const hasil = bangunPrefillLpj({
      card: CARD_HONOR_COMINGSOON,
      bku: { uraian: 'Honor guru', tanggal: '2026-07-10' },
      menu: 'honor',
    })
    expect(hasil.subPilih?.id).toBe('depan')
  })

  it('sub hasil parser Mamin menang atas default saat cocok', () => {
    const hasil = bangunPrefillLpj({
      card: CARD_MAMIN,
      bku: { uraian: 'Konsumsi kegiatan pelatihan guru', kegiatanNama: 'Pelatihan', tanggal: '2026-07-10' },
      menu: 'mamin',
      subId: 'kegiatan',
    })
    expect(hasil.subPilih?.id).toBe('kegiatan')
    // maminJenis hanya isyarat routing internal — tidak boleh ikut ke form.
    expect(hasil.tambahan.maminJenis).toBeUndefined()
  })
})

describe('bangunPrefillLpj — tanggal & perjalanan dinas', () => {
  it('tanggal tampil panjang untuk form, ISO utuh di kunci pejabat', () => {
    const hasil = bangunPrefillLpj({
      card: CARD_MAMIN,
      bku: { uraian: 'Konsumsi rapat dewan guru', kegiatanNama: 'Rapat Dewan Guru', tanggal: '2026-07-10' },
      menu: 'mamin',
    })
    // Field form memakai tanggal terbaca operator (template Sprint 006 menimpa
    // nilai ISO dari peta prefill) — kunci pejabat yang tetap ISO.
    expect(hasil.tambahan.tanggal).toBe('10 Juli 2026')
    expect(hasil.tambahan.tanggalAcara).toBe('10 Juli 2026')
    expect(hasil.tambahan.kunciPejabat.tanggal).toBe('2026-07-10')
    expect(hasil.diisi).toEqual(expect.arrayContaining(['acara', 'tanggal', 'tanggalAcara']))
  })

  it('perjalanan dinas menyertakan paket SPPD terisi tanggal ISO', () => {
    const hasil = bangunPrefillLpj({
      card: { id: 'perjalanan_dinas', nama: 'Perjalanan Dinas', subKategori: [{ id: 'spd', label: 'SPPD' }] },
      bku: { uraian: 'Perjalanan dinas ke Bandung 1 hari', tanggal: '2026-07-11' },
      menu: 'perjalanan_dinas',
    })
    expect(hasil.sppdTambahan).toBeInstanceOf(Object)
    expect(hasil.sppdTambahan.tanggal).toBe('2026-07-11')
  })
})

describe('bangunPrefillLpj — kemurnian', () => {
  it('tidak mengubah objek bku maupun formData yang diberikan', () => {
    const bku = { uraian: 'Konsumsi rapat', kegiatanNama: 'Rapat', tanggal: '2026-07-10' }
    const formData = { acara: 'sudah diisi user' }
    const bkuLama = JSON.stringify(bku)
    const formLama = JSON.stringify(formData)

    const hasil = bangunPrefillLpj({ card: CARD_MAMIN, bku, menu: 'mamin', formData })

    expect(JSON.stringify(bku)).toBe(bkuLama)
    expect(JSON.stringify(formData)).toBe(formLama)
    // Nilai yang sudah ada di form tercatat sebagai tertimpa, bukan hilang diam.
    expect(hasil.tertimpa).toContain('acara')
    expect(hasil.tambahan.acara).not.toBe('sudah diisi user')
  })
})
