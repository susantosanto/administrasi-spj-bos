// ASIK — port spjjf transpor-docs.js (5 lembar + rekap pajak) → HTML render.
import { describe, it, expect } from 'vitest'
import {
  buildTransporBuktiDoc, buildTransporKwitansiDoc, buildTransporSptDoc,
  buildTransporSppdDoc, buildTransporVisumDoc, buildTransporPaketHtml,
  getRekapPajakPeriodMeta, buildRekapPajakStructuredRows, buildRekapPajakDocHtml,
  calcTransporTotals, transporTotal, getTransporMonthKey,
  fmtRp, fmtTanggalDash, formatMonthKeyLabel,
  computePajakTotals, getFilteredPajakItems, defaultPajakConfig,
  type TransporItem, type School, type Employee, type PajakItem,
} from './index'

const school: School = {
  sekolah: 'SD CONTOH', instansi: 'PEMERINTAH KABUPATEN\nDINAS PENDIDIKAN',
  alamat: 'Jl X No 1', kepsekNama: 'KS', bendaharaNama: 'BEND',
  kecamatan: 'LEMBANG', kota: 'BANDUNG BARAT', tahun: '2026',
} as School

const employees: Employee[] = [
  { id: 'e1', nama: 'GURU SATU', nip: '111', jabatan: 'GURU', hadir: true },
  { id: 'e3', nama: 'KS TIGA', nip: '333', jabatan: 'KEPALA SEKOLAH', hadir: true },
]

const tr: TransporItem = {
  id: 't1', bulanKey: '2026-08', nomorBnu: 'BNU-T1', tanggal: '2026-08-20',
  nomorSpt: '400.2.3.2/038/sd-133/SPT/VIII/2026', nomorSppd: '400.2.3.2/038/sd-133/SPPD/VIII/2026',
  kodeRekening: '5.1.02.04.01.0003', kegiatan: 'Transpor Rapat Koordinasi', maksud: 'Koordinasi',
  tempatTujuan: 'Kab. Bandung Barat', tanggalKembali: '2026-08-21',
  participants: [
    { nama: 'GURU SATU', jabatan: 'GURU', volume: 1, tarif: 75000 },
    { nama: 'GURU DUA', jabatan: 'GURU', volume: 1, tarif: 75000 },
  ],
} as unknown as TransporItem

const pajakItems: PajakItem[] = [
  { id: 'p1', bulanKey: '2026-08', uraianPajak: 'Setor PPh 21', nilaiBelanja: 4000000, jenisPajak: 'pph21', nominalPajak: 200000, tanggalBayar: '2026-08-25', ntpn: 'NTPN1', kodeBilling: 'BILL1' },
  { id: 'p2', bulanKey: '2026-09', uraianPajak: 'Setor PPN', nilaiBelanja: 1000000, jenisPajak: 'ppn', nominalPajak: 110000, tanggalBayar: '2026-09-10', ntpn: '', kodeBilling: '' },
] as PajakItem[]

describe('GASS port spjjf transpor-docs.js (5 lembar + rekap pajak)', () => {
  it('helper: calcTransporTotals / getTransporMonthKey / fmt', () => {
    expect(calcTransporTotals(tr)).toEqual({ count: 2, total: 150000 })
    // beda perilaku terdokumentasi: transporTotal memakai volume||1
    expect(transporTotal(tr)).toBe(150000)
    expect(calcTransporTotals({ id: 'x', participants: [{ tarif: 75000 }] } as TransporItem).total).toBe(0)
    expect(getTransporMonthKey(tr)).toBe('2026-08')
    expect(getTransporMonthKey({ id: 'y', tanggal: '2026-07-02' } as TransporItem)).toBe('2026-07')
    expect(fmtRp(150000)).toBe('Rp 150.000')
    expect(fmtRp(150000, false)).toBe('150.000')
    expect(fmtTanggalDash('2026-08-20')).toBe('20-08-2026')
    expect(formatMonthKeyLabel('2026-08')).toBe('Agustus 2026')
    expect(formatMonthKeyLabel('all')).toBe('Semua Bulan')
  })

  it('buildTransporBuktiDoc (landscape, JUMLAH, escape)', () => {
    const html = buildTransporBuktiDoc(tr, school, employees)
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('DAFTAR BUKTI PENERIMA TRANSPOR PERJALANAN DINAS BENDAHARA KE BANK')
    expect(html).toContain('BULAN AGUSTUS 2026')
    expect(html).toContain('GURU SATU')
    expect(html).toContain('150.000')
    expect(html).toContain('UNIT COST (Rp)')
    expect(html).toContain('Dibayar Lunas Tgl. 20-08-2026')
    const evil = { ...tr, judulDaftar: '<img src=x onerror=alert(1)>' } as unknown as TransporItem
    expect(buildTransporBuktiDoc(evil, school, employees)).not.toContain('<img src=x')
  })

  it('buildTransporKwitansiDoc', () => {
    const html = buildTransporKwitansiDoc(tr, school, employees)
    expect(html).toContain('doc-page is-portrait')
    expect(html).toContain('K W I T A N S I')
    expect(html).toContain('terbilang-box')
    expect(html).toContain('Rupiah')
    expect(html).toContain('Agustus 2026') // formatMonthKeyLabel(getTransporMonthKey)
    expect(html).toContain('2 orang penerima')
    expect(html).toContain('Mengetahui/Menyetujui')
  })

  it('buildTransporSptDoc + buildTransporSppdDoc', () => {
    const spt = buildTransporSptDoc(tr, school, employees)
    expect(spt).toContain('SURAT PERINTAH TUGAS')
    expect(spt).toContain('MEMERINTAHKAN')
    expect(spt).toContain('400.2.3.2/038/sd-133/SPT/VIII/2026')
    expect(spt).toContain('20 Agustus 2026 s.d. 21 Agustus 2026')
    expect(spt).toContain('KEPALA SEKOLAH')

    const sppd = buildTransporSppdDoc(tr, school, employees)
    expect(sppd).toContain('SURAT PERINTAH PERJALANAN DINAS')
    expect(sppd).toContain('GURU SATU')
    expect(sppd).toContain('GURU DUA') // pengikut ke-2
    expect(sppd).toContain('BOS APBN')

    // tanpa peserta → memakai kepala sekolah sebagai default
    const kosong = buildTransporSppdDoc({ id: 'k' } as TransporItem, school, employees)
    expect(kosong).toContain('Tidak ada pengikut')
    expect(kosong).toContain('KEPALA SEKOLAH')
  })

  it('buildTransporVisumDoc (+opsional stempel data-URL)', () => {
    const html = buildTransporVisumDoc(tr, school, employees)
    expect(html).toContain('doc-page is-portrait')
    expect(html).toContain('Berangkat dari')
    expect(html).toContain('Telah diperiksa dengan keterangan')
    expect(html).not.toContain('data:image/')
    const cap = { ...tr, visumStamp: 'data:image/png;base64,ZZZ', visumStampSize: 140 } as unknown as TransporItem
    const html2 = buildTransporVisumDoc(cap, school, employees)
    expect(html2).toContain('data:image/png;base64,ZZZ')
    expect(html2).toContain('width:140px')
  })

  it('rekap pajak: meta periode', () => {
    const all = getRekapPajakPeriodMeta(defaultPajakConfig(), undefined, '2026')
    expect(all.periodSubtitle).toBe('JANUARI s/d DESEMBER 2026')
    expect(all.monthIndices.length).toBe(12)
    const smt1 = getRekapPajakPeriodMeta({ ...defaultPajakConfig(), periodeFilter: 'smt1' }, undefined, '2026')
    expect(smt1.periodSubtitle).toBe('JANUARI s/d JUNI 2026')
    expect(smt1.defaultSignDate).toBe('Juni 2026')
    const bulan = getRekapPajakPeriodMeta({ ...defaultPajakConfig(), periodeFilter: 'active_month' }, '2026-08', '2026')
    expect(bulan.periodSubtitle).toBe('BULAN AGUSTUS 2026')
    expect(bulan.monthIndices).toEqual([7])
  })

  it('buildRekapPajakStructuredRows + computePajakTotals + filter', () => {
    expect(computePajakTotals(pajakItems)).toEqual({ belanja: 5000000, pph21: 200000, pph22: 0, pph23: 0, ppn: 110000, totalPajak: 310000 })
    expect(getFilteredPajakItems(pajakItems, { ...defaultPajakConfig(), periodeFilter: 'smt1' })).toHaveLength(0)
    expect(getFilteredPajakItems(pajakItems, { ...defaultPajakConfig(), periodeFilter: 'smt2' })).toHaveLength(2)
    expect(getFilteredPajakItems(pajakItems, { ...defaultPajakConfig(), periodeFilter: 'active_month' }, '2026-08')).toHaveLength(1)

    const { rows, tot, meta } = buildRekapPajakStructuredRows(pajakItems, defaultPajakConfig(), undefined, '2026')
    expect(meta.year).toBe('2026')
    // 12 bulan: 2 terisi (Agu+Sep) + 10 kosong
    expect(rows.length).toBe(12)
    expect(rows.filter(r => r.isEmptyMonth).length).toBe(10)
    expect(tot.pph21).toBe(200000)
    expect(tot.ppn).toBe(110000)

    const tanpaKosong = buildRekapPajakStructuredRows(pajakItems, { ...defaultPajakConfig(), tampilBulanKosong: false }, undefined, '2026')
    expect(tanpaKosong.rows.length).toBe(2)
  })

  it('buildRekapPajakDocHtml (landscape + TTD)', () => {
    const html = buildRekapPajakDocHtml(pajakItems, school, employees, { year: '2026' })
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('REKAP RINCIAN PEMBAYARAN PAJAK')
    expect(html).toContain('SD CONTOH')
    expect(html).toContain('NTPN')
    expect(html).toContain('NTPN1')
    expect(html).toContain('Jumlah')
    expect(html).toContain('BENDAHARA BOS')
    expect(html).toContain('BANDUNG BARAT')
  })

  it('buildTransporPaketHtml = 5 lembar (+ rekap pajak opsional)', () => {
    const html = buildTransporPaketHtml(tr, school, employees)
    expect(html.match(/class="page-break"/g)?.length).toBe(4)
    expect(html).toContain('DAFTAR BUKTI PENERIMA TRANSPOR')
    expect(html).toContain('K W I T A N S I')
    expect(html).toContain('SURAT PERINTAH TUGAS')
    expect(html).toContain('SURAT PERINTAH PERJALANAN DINAS')
    expect(html).toContain('Telah diperiksa dengan keterangan')

    const withPajak = buildTransporPaketHtml(tr, school, employees, { pajak: { items: pajakItems, year: '2026' } })
    expect(withPajak.match(/class="page-break"/g)?.length).toBe(5)
    expect(withPajak).toContain('REKAP RINCIAN PEMBAYARAN PAJAK')
  })
})
