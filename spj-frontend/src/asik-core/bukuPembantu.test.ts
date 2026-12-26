// ASIK — port spjjf honor-docs.js SHEET 3 (Buku Pembantu + Berita Acara Kas) → data + HTML.
import { describe, it, expect } from 'vitest'
import {
  decomposeCashDenominations, computeBukuPembantuAndBaKasData, buildBukuPembantuOrBaKasDocHtml,
  defaultBukuConfig,
  type BukuPembantuConfig, type School, type Employee, type BkuLedgerRow, type PajakItem,
} from './index'

const school: School = {
  sekolah: 'SD CONTOH', npsn: '20209999', kecamatan: 'LEMBANG', kota: 'BANDUNG BARAT',
  sumberDana: 'BOSP Reguler', kepsekNama: 'KS', bendaharaNama: 'BEND', tahun: '2026',
} as School
const employees: Employee[] = [{ id: 'e3', nama: 'KS TIGA', nip: '333', jabatan: 'KEPALA SEKOLAH', hadir: true }]

let seq = 0
function row(p: Partial<BkuLedgerRow>): BkuLedgerRow {
  seq++
  return {
    id: `r${seq}`, no: seq, tanggal: '2026-08-15', bulanKey: '2026-08',
    program: '', rekening: '', noBukti: '', uraian: '', penerimaan: 0, pengeluaran: 0,
    saldo: 0, rowType: 'belanja', ...p,
  } as BkuLedgerRow
}

const ledger: BkuLedgerRow[] = [
  row({ id: 'a', uraian: 'Penerimaan BOS Gelombang 1', rowType: 'penerimaan_dana', noBukti: 'BBU-01', penerimaan: 10000000, saldo: 10000000 }),
  row({ id: 'b', uraian: 'Tarik tunai untuk kas harian', rowType: 'mutasi_kas', noBukti: 'MTS-01', pengeluaran: 1000000, saldo: 9000000 }),
  row({ id: 'c', uraian: 'Pergeseran uang ke kas tunai', rowType: 'mutasi_kas', noBukti: 'MTS-02', penerimaan: 1000000, saldo: 9000000 }),
  row({ id: 'd', uraian: 'Pembelian alat tulis (BPU)', noBukti: 'BPU-001', pengeluaran: 100000, saldo: 8900000 }),
  row({ id: 'e', uraian: 'Honor pembina ekskul (BNU)', noBukti: 'BNU-001', pengeluaran: 500000, saldo: 8400000 }),
  row({ id: 'f', uraian: 'Setor PPh 21 bulan Agustus', rowType: 'pajak', noBukti: 'PJK-01', pengeluaran: 200000, saldo: 8200000 }),
]

const pajakItems: PajakItem[] = [
  { id: 'p1', bulanKey: '2026-08', uraianPajak: 'Setor PPh 21', nilaiBelanja: 4000000, jenisPajak: 'pph21', nominalPajak: 200000, ntpn: 'NTPN-XYZ' },
] as PajakItem[]

describe('GASS port spjjf buku pembantu + BA kas', () => {
  it('decomposeCashDenominations', () => {
    const d = decomposeCashDenominations(157300)
    expect(d.kertas.reduce((s, k) => s + k.sub, 0)).toBe(157000)
    expect(d.kertas[0]).toEqual({ nom: 100000, qty: 1, sub: 100000 })
    expect(d.logam.reduce((s, k) => s + k.sub, 0)).toBe(300)
    expect(decomposeCashDenominations(0).kertas.every((k) => k.qty === 0)).toBe(true)
  })

  it('compute: workedMonth, saldo bank/tunai/pajak, NTPN otomatis', () => {
    const res = computeBukuPembantuAndBaKasData({ bkuLedger: ledger, pajakItems, year: '2026' })
    expect(res.yr).toBe('2026')
    expect(res.workedMonths).toEqual(['2026-08'])
    expect(res.selBulan).toBe('all') // defaultBukuConfig().bulan = 'all' (mirror spjjf `buku_bulan`)
    const agu = res.byMonth['2026-08']
    expect(agu.bankEntries.length).toBe(3) // BBU, tarik tunai, honor BNU
    expect(agu.tunaiEntries.length).toBe(2) // pergeseran + BPU
    expect(agu.pajakEntries.length).toBe(1)
    // bank: 10.000.000 - 1.000.000 - 500.000 = 8.500.000
    expect(agu.bankClose).toBe(8500000)
    // tunai: +1.000.000 - 100.000 = 900.000
    expect(agu.tunaiClose).toBe(900000)
    expect(agu.pajakClose).toBe(-200000)
    expect(agu.bkuClose).toBe(8200000) // saldo baris terakhir
    // penautan NTPN otomatis ke uraian pajak
    expect(agu.pajakEntries[0].ntpn).toBe('NTPN-XYZ')
    expect(agu.pajakEntries[0].uraian).toContain('(NTPN: NTPN-XYZ)')
    expect(agu.pajakEntries[0].jenisCol).toBe('pph21')
  })

  it('build bank (landscape) + periode + escape', () => {
    const res = computeBukuPembantuAndBaKasData({ bkuLedger: ledger, pajakItems, year: '2026', cfg: { jenisBuku: 'bank', bulan: 'all' } })
    const html = buildBukuPembantuOrBaKasDocHtml(res, school, employees)
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('BUKU PEMBANTU BANK')
    expect(html).toContain('JANUARI s/d AGUSTUS TAHUN 2026') // bulan 'all' → s/d bulan terakhir berdata
    expect(html).toContain('20209999')
    expect(html).toContain('BANK BJB')
    expect(html).toContain('Saldo Awal Tahun 2026')
    expect(html).toContain('JUMLAH PENUTUPAN')
    expect(html).toContain('BNU-001')
    expect(html).not.toContain('Tidak ada transaksi mutasi pada periode ini (NIHIL).')

    const evil = computeBukuPembantuAndBaKasData({
      bkuLedger: [row({ uraian: '<img src=x onerror=alert(1)>', penerimaan: 1000, saldo: 1000 })],
      year: '2026',
    })
    expect(buildBukuPembantuOrBaKasDocHtml(evil, school, employees)).not.toContain('<img src=x')
  })

  it('build kas tunai + pajak (judul berbeda)', () => {
    const tunai = buildBukuPembantuOrBaKasDocHtml(
      computeBukuPembantuAndBaKasData({ bkuLedger: ledger, year: '2026', cfg: { jenisBuku: 'tunai' } }), school, employees)
    expect(tunai).toContain('BUKU PEMBANTU KAS TUNAI')
    const pajak = buildBukuPembantuOrBaKasDocHtml(
      computeBukuPembantuAndBaKasData({ bkuLedger: ledger, pajakItems, year: '2026', cfg: { jenisBuku: 'pajak' } }), school, employees)
    expect(pajak).toContain('BUKU PEMBANTU PAJAK')
    expect(pajak).toContain('NTPN-XYZ')
  })

  it('BA kas: nomor default romawi, dekomposisi uang, selisih NIHIL', () => {
    // saldo BKU = bank + tunai → selisih 0 (NIHIL)
    const l = ledger.map((r, i) => (i === ledger.length - 1 ? { ...r, saldo: 8500000 + 900000 } : r))
    const res = computeBukuPembantuAndBaKasData({ bkuLedger: l, year: '2026', cfg: { jenisBuku: 'bakas', bulan: '2026-08' } })
    expect(res.selBulan).toBe('2026-08') // bakas dengan bulan eksplisit
    const html = buildBukuPembantuOrBaKasDocHtml(res, school, employees)
    expect(html).toContain('doc-page is-portrait')
    expect(html).toContain('BERITA ACARA PEMERIKSAAN KAS')
    expect(html).toContain('421.2/BA-KAS/VIII/2026')
    expect(html).toContain('Uang kertas pecahan Rp')
    expect(html).toContain('NIHIL')
    expect(html).toContain('Yang Diperiksa,')
    expect(html).toContain('Yang Memeriksa,')

    const cfgNomor: BukuPembantuConfig = { ...defaultBukuConfig(), jenisBuku: 'bakas', bulan: '2026-08', nomorBa: '421.2/BA-KAS-CUSTOM/2026' }
    const html2 = buildBukuPembantuOrBaKasDocHtml(
      computeBukuPembantuAndBaKasData({ bkuLedger: l, year: '2026', cfg: cfgNomor }), school, employees)
    expect(html2).toContain('421.2/BA-KAS-CUSTOM/2026')

    // selisih ≠ 0 → label SELISIH
    const l2 = ledger.map((r, i) => (i === ledger.length - 1 ? { ...r, saldo: 9999999 } : r))
    const html3 = buildBukuPembantuOrBaKasDocHtml(
      computeBukuPembantuAndBaKasData({ bkuLedger: l2, year: '2026', cfg: { jenisBuku: 'bakas', bulan: '2026-08' } }), school, employees)
    expect(html3).toContain('(SELISIH)')
    expect(html3).toContain('Periksa mutasi kas/bank.')
  })

  it('tanpa data ledger → tidak crash', () => {
    const res = computeBukuPembantuAndBaKasData({ year: '2026' })
    expect(res.workedMonths).toHaveLength(0)
    const html = buildBukuPembantuOrBaKasDocHtml(res, school, employees)
    expect(html).toContain('NIHIL')
  })
})
