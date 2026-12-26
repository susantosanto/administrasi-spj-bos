// ASIK — port spjjf rkas12.js (Daya Serap 12 Komponen Juknis BOSP): state + analytics + doc.
import { describe, it, expect } from 'vitest'
import {
  getDefaultRkas12State, sanitizeRkas12State, fmtPctId,
  getKomponenCodeFromProgram, mapDraftToKomponen12,
  computeBkuRealizationBy12Komponen, getRkas12Analytics, computeJuknisChecks,
  buildRkas12DocHtml,
  type Rkas12Config, type School, type Employee, type BkuDraft,
} from './index'
import { BOSP_12_KOMPONEN_MASTER } from './bosp12'

const school: School = {
  sekolah: 'SD CONTOH', npsn: '20209999', kecamatan: 'LEMBANG', kota: 'BANDUNG BARAT',
  tahun: '2026',
} as School
const employees: Employee[] = [{ id: 'e3', nama: 'KS TIGA', nip: '333', jabatan: 'KEPALA SEKOLAH', hadir: true }]

function draft(p: Partial<BkuDraft>): BkuDraft {
  return {
    id: 'd1', tanggal: '2026-08-15', bulanKey: '2026-08',
    program: '', rekening: '', noBukti: '', uraian: '', kategori: 'lainnya', jenis: '', jumlah: 0,
    ...p,
  } as BkuDraft
}

describe('GASS port spjjf rkas12 (Daya Serap 12 Komponen)', () => {
  it('default state: pagu 162.240.000 KLOP dengan master', () => {
    const def = getDefaultRkas12State()
    expect(def.pagu).toBe(162240000)
    expect(def.items).toHaveLength(12)
    expect(def.viewMode).toBe('rkas')
    const total = def.items.reduce((s, i) => s + i.operasi + i.modal, 0)
    expect(total).toBe(162240000) // default master → 100% KLOP
  })

  it('sanitize: merge item user dengan master, default saat kosong', () => {
    const empty = sanitizeRkas12State(null, school)
    expect(empty.items.map((i) => i.kode)).toEqual(BOSP_12_KOMPONEN_MASTER.map((m) => m.kode))
    expect(empty.tahun).toBe('2026')

    // user mengubah satu item → hanya item itu berubah, sisanya default
    const edited = sanitizeRkas12State({
      pagu: 'abc', tahun: '', viewMode: 'bku', sourceLabel: '',
      items: [{ kode: '12', uraian: 'x', operasi: 1000, modal: -5, rincian: '' }],
    }, school)
    expect(edited.pagu).toBe(162240000) // NaN → default
    expect(edited.tahun).toBe('2026')   // school.tahun
    expect(edited.viewMode).toBe('bku')
    expect(edited.sourceLabel).toBe('RKAS TA 2026 Terverifikasi (24 Hal. PDF)')
    const i12 = edited.items.find((i) => i.kode === '12')!
    expect(i12.operasi).toBe(1000)
    expect(i12.modal).toBe(0)           // negatif → 0
    const i01 = edited.items.find((i) => i.kode === '01')!
    expect(i01.operasi).toBe(0)         // curItems ada tapi tak disentuh → 0 (bukan default)
    expect(i01.rincian).toBe(BOSP_12_KOMPONEN_MASTER[0].rincian) // rincian fallback master
  })

  it('fmtPctId + getKomponenCodeFromProgram', () => {
    expect(fmtPctId(12.345)).toBe('12,35%')
    expect(fmtPctId(NaN)).toBe('0,00%')
    expect(getKomponenCodeFromProgram('03.05. Kegiatan')).toBe('05')
    expect(getKomponenCodeFromProgram('07.12.02. Honor')).toBe('12')
    expect(getKomponenCodeFromProgram('tanpa kode')).toBe('')
    expect(getKomponenCodeFromProgram('03.99. tak ada di master')).toBe('')
  })

  it('mapDraftToKomponen12: heuristik penuh', () => {
    expect(mapDraftToKomponen12(draft({ program: '06.07.01. Listrik' }))).toBe('07')
    expect(mapDraftToKomponen12(draft({ rekening: '5.1.02.02.01.0013' }))).toBe('12')
    expect(mapDraftToKomponen12(draft({ kategori: 'honor' }))).toBe('12')
    expect(mapDraftToKomponen12(draft({ uraian: 'Paket data internet' }))).toBe('07')
    expect(mapDraftToKomponen12(draft({ uraian: 'Buku siswa kelas 1' }))).toBe('02')
    expect(mapDraftToKomponen12(draft({ kategori: 'tukang' }))).toBe('08')
    expect(mapDraftToKomponen12(draft({ uraian: 'Renovasi plafon' }))).toBe('08')
    expect(mapDraftToKomponen12(draft({ kategori: 'ekskul' }))).toBe('03')
    expect(mapDraftToKomponen12(draft({ uraian: 'ANBK kelas 6' }))).toBe('04')
    expect(mapDraftToKomponen12(draft({ uraian: 'Workshop guru' }))).toBe('06')
    expect(mapDraftToKomponen12(draft({ uraian: 'MPLS peserta didik baru' }))).toBe('01')
    expect(mapDraftToKomponen12(draft({ uraian: 'Operasional lain' }))).toBe('05')
  })

  it('computeBkuRealizationBy12Komponen: agregasi per kode', () => {
    const res = computeBkuRealizationBy12Komponen([
      draft({ id: 'a', kategori: 'honor', jumlah: 500000 }),
      draft({ id: 'b', kategori: 'honor', jumlah: 300000 }),
      draft({ id: 'c', uraian: 'Buku perpustakaan', jumlah: 200000 }),
      draft({ id: 'd', jumlah: 0 }), // nominal 0 → lewati
      draft({ id: 'e', uraian: 'Pembelian kursi', jumlah: 100000 }),
    ])
    expect(res.byKode['12']).toEqual({ jumlah: 800000, count: 2 })
    expect(res.byKode['02'].jumlah).toBe(200000)
    expect(res.totalJumlah).toBe(1100000)
    expect(res.totalRows).toBe(4)
  })

  it('analytics: default → KLOP, dengan BKU → sisa & persen', () => {
    const def = getDefaultRkas12State()
    const clean = getRkas12Analytics(def, [])
    expect(clean.diff).toBe(0)
    expect(clean.pctTotal).toBeCloseTo(100, 6)
    expect(clean.totalRkas).toBe(162240000)
    expect(clean.totalBku).toBe(0)
    expect(clean.rows).toHaveLength(12)

    const withBku = getRkas12Analytics(def, [
      draft({ kategori: 'honor', jumlah: 29200000 }),
      draft({ uraian: 'Buku siswa', jumlah: 4650000 }),
    ])
    expect(withBku.totalBku).toBe(33850000)
    expect(withBku.totalSisa).toBe(162240000 - 33850000)
    const r12 = withBku.rows.find((r) => r.kode === '12')!
    expect(r12.bkuJumlah).toBe(29200000)
    expect(r12.sisa).toBe(0)
    expect(r12.pctSerapVsRkas).toBeCloseTo(100, 6)
    expect(withBku.rows.find((r) => r.kode === '02')!.bkuCount).toBe(1)
  })

  it('computeJuknisChecks: default KLOP semua; honor >20% gagal', () => {
    const def = getDefaultRkas12State()
    const checks = computeJuknisChecks(getRkas12Analytics(def, []))
    expect(checks).toHaveLength(4)
    expect(checks.every((c) => c.ok)).toBe(true)
    expect(checks[0].value).toBe('100,00% KLOP')
    expect(checks[0].icon).toBe('check_circle')

    // honor dinaikkan jadi 40% pagu → pos12 gagal
    const bad: Rkas12Config = {
      ...def,
      items: def.items.map((i) => (i.kode === '12' ? { ...i, operasi: 65000000 } : i)),
    }
    const badChecks = computeJuknisChecks(getRkas12Analytics(bad, []))
    expect(badChecks[0].ok).toBe(false) // pagu tak klop
    expect(badChecks[0].icon).toBe('warning')
    expect(badChecks[2].ok).toBe(false) // pos12 > 20%
    expect(badChecks[2].desc).toContain('Melebihi batas maksimal 20%')

    // pos02 di bawah 10%
    const low02: Rkas12Config = { ...def, items: def.items.map((i) => (i.kode === '02' ? { ...i, operasi: 0, modal: 1000000 } : i)) }
    const c02 = computeJuknisChecks(getRkas12Analytics(low02, []))
    expect(c02[1].ok).toBe(false)
    expect(c02[1].desc).toContain('Di bawah 10% pagu')
  })

  it('buildRkas12DocHtml: isi dokumen + mode BKU + escape', () => {
    const def = getDefaultRkas12State()
    const data = getRkas12Analytics(def, [draft({ kategori: 'honor', jumlah: 1000000 })])
    const html = buildRkas12DocHtml(data, school, employees)
    expect(html).toContain('doc-page is-portrait')
    expect(html).toContain('DAYA SERAP ANGGARAN BIAYA BOSP BERDASARKAN KOMPONEN PENGGUNAAN')
    expect(html).toContain('TAHUN ANGGARAN 2026')
    expect(html).toContain('20209999')
    expect(html).toContain('Kode<br>Komponen')
    expect(html).toContain('background:#00b050')
    expect(html).toContain('162.240.000')
    expect(html).toContain('KS TIGA')
    expect(html).toContain('Telah diverifikasi')
    expect(html).not.toContain('(BERDASARKAN REALISASI BKU TERIMPOR)')

    const bkuData = getRkas12Analytics({ ...def, viewMode: 'bku' }, [draft({ kategori: 'honor', jumlah: 1000000 })])
    const htmlBku = buildRkas12DocHtml(bkuData, school, employees)
    expect(htmlBku).toContain('(BERDASARKAN REALISASI BKU TERIMPOR)')
    expect(htmlBku).toContain('1.000.000')

    const evil = getRkas12Analytics({
      ...def, pengawasNama: '<img src=x onerror=alert(1)>', pengawasNip: '"><script>',
    }, [])
    expect(buildRkas12DocHtml(evil, school, employees)).not.toContain('<img src=x')
  })

  it('buildRkas12DocHtml: pengawas kosong → baris pengawas tidak muncul', () => {
    const def = getDefaultRkas12State()
    const html = buildRkas12DocHtml(getRkas12Analytics(def, []), school, employees)
    expect(html).toContain('Pengawas Bina,')
    expect(html).not.toContain('height:46px;') // tidak ada slot ttd pengawas
  })
})
