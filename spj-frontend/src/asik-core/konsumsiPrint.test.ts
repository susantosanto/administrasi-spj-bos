// ASIK — port spjjf konsumsi-docs.js (4 lembar) + helper murni konsumsi.js → HTML render.
import { describe, it, expect } from 'vitest'
import {
  getHariKeLabel, cleanCombinedKonsumsiAgenda, formatKonsumsiCompSummary,
  getDefaultKonsumsiGridCaptions, ensureKonsumsiPhotoGrid, KONSUMSI_GRID_LABELS,
  buildPenerimaKonsumsiHtml, buildDaftarHadirKegiatanHtml, buildResumeRapatHtml,
  buildDokumentasiKonsumsiHtml, buildKonsumsiPaketHtml,
  getSmartMeetingMeta, getMeetingParticipants,
  fmtDateId, fmtBulanTahun, docPageCss,
  type Meeting, type School, type Employee,
} from './index'

const school: School = {
  sekolah: 'SD CONTOH', instansi: 'PEMERINTAH KABUPATEN\nDINAS PENDIDIKAN',
  alamat: 'Jl X No 1', kepsekNama: 'KS', bendaharaNama: 'BEND',
  kecamatan: 'LEMBANG', kota: 'BANDUNG BARAT', tahun: '2026',
} as School

const employees: Employee[] = [
  { id: 'e1', nama: 'GURU SATU', nip: '111', jabatan: 'GURU', golongan: 'IV/a', hadir: true },
  { id: 'e2', nama: 'GURU DUA', nip: '222', jabatan: 'GURU', golongan: 'III/b', hadir: true },
  { id: 'e3', nama: 'KS TIGA', nip: '333', jabatan: 'KEPALA SEKOLAH', hadir: true },
  { id: 'e4', nama: 'TIDAK HADIR', nip: '444', jabatan: 'GURU', hadir: false },
]

const mtg: Meeting = {
  id: 'm1', nomorBnu: 'BNU-01', agenda: 'Rapat Koordinasi Guru', tanggal: '2026-08-24',
  waktu: '08.00 - 10.00', tempat: 'Ruang Guru', nominal: 60000, program: '03.03.06.',
  kodeKegiatan: '5.1.02.01', resume: 'Disepakati program semester ganjil.', notulisId: 'e1',
  cetakResume: true, volumePerOrang: 1,
} as unknown as Meeting

describe('GASS port spjjf konsumsi-docs.js (4 lembar)', () => {
  it('helper murni: hari-ke, agenda, komposisi', () => {
    expect(getHariKeLabel(1)).toBe('HARI PERTAMA')
    expect(getHariKeLabel(3)).toBe('HARI KETIGA')
    expect(getHariKeLabel(12)).toBe('HARI KE-12')
    expect(cleanCombinedKonsumsiAgenda('')).toBe('Kegiatan Rapat Sekolah')
    expect(cleanCombinedKonsumsiAgenda('konsumsi (makan) rapat komite')).toBe('Rapat komite')
    expect(cleanCombinedKonsumsiAgenda('Makan Siang Rapat')).toBe('Makan Siang Rapat')
  })

  it('formatKonsumsiCompSummary per mode', () => {
    expect(formatKonsumsiCompSummary(null)).toBe('')
    expect(formatKonsumsiCompSummary({ participantMode: 'tukang', tukangCount: 2 } as any)).toBe('2 Pekerja / Tukang Pemeliharaan')
    expect(formatKonsumsiCompSummary({ participantMode: 'tamu_only', tamuCount: 3, ketTamu: 'Narasumber' } as any)).toBe('3 Tamu Dinas (Narasumber)')
    expect(formatKonsumsiCompSummary({ participantMode: 'guru_plus_tamu', guruCount: 5, tamuCount: 0, ketTamu: 'X' } as any)).toBe('5 Guru/PTK Internal')
    expect(formatKonsumsiCompSummary({ participantMode: 'guru_plus_tamu', guruCount: 5, tamuCount: 2, ketTamu: 'Komite' } as any)).toBe('5 Guru/PTK + 2 Tamu (Komite)')
  })

  it('getSmartMeetingMeta + getMeetingParticipants (dependency disuntik)', () => {
    const meta = getSmartMeetingMeta(mtg, employees)
    expect(meta.nominal).toBe(60000)
    expect(meta.isKlop).toBe(true) // 3 porsi? jumlahPeserta=2 → 2*1*30000=60000
    expect(meta.hargaSatuan).toBe(30000)
    const peserta = getMeetingParticipants(mtg, employees)
    expect(peserta.length).toBe(meta.jumlahPeserta)
    expect(peserta[0].nama).toBe('GURU SATU')
    expect(peserta.every(p => p.satuan === 'Porsi')).toBe(true)
    // tanpa mtg → hanya karyawan ber-flag hadir
    expect(getMeetingParticipants(null, employees).map(p => p.nama)).toEqual(['GURU SATU', 'GURU DUA', 'KS TIGA'])
  })

  it('grid foto: label + default caption + normalisasi non-mutating', () => {
    expect(KONSUMSI_GRID_LABELS.length).toBe(4)
    const caps = getDefaultKonsumsiGridCaptions(mtg, employees)
    expect(caps.length).toBe(4)
    expect(caps[3]).toContain('Orang')
    const g = ensureKonsumsiPhotoGrid({ id: 'x' } as Meeting)
    expect(g.slots.length).toBe(4)
    expect(g.fit).toBe('contain')
    expect(g.boxH).toBe(150)
    expect(g.slots[0].dataUrl).toBe('')
    expect(g.slots[0].caption).toBe(getDefaultKonsumsiGridCaptions({ id: 'x' } as Meeting)[0])
    // salinan, bukan mutasi input
    const input = { id: 'y', photoGrid: [{ dataUrl: 'd', caption: 'Kustom' }] } as unknown as Meeting
    const g2 = ensureKonsumsiPhotoGrid(input)
    expect(g2.slots[0].caption).toBe('Kustom')
    expect((input as any).photoGrid.length).toBe(1)
  })

  it('buildPenerimaKonsumsiHtml (landscape, multi-hari, escape)', () => {
    const html = buildPenerimaKonsumsiHtml(mtg, school, employees)
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('DAFTAR BUKTI PENERIMA KONSUMSI KEGIATAN')
    expect(html).toContain('BULAN AGUSTUS 2026')
    expect(html).toContain('GURU SATU')
    expect(html).toContain('JUMLAH')
    expect(html).toContain('Bendahara BOS,')
    // escape
    const evil = { ...mtg, agenda: '<script>alert(1)</script>' } as unknown as Meeting
    expect(buildPenerimaKonsumsiHtml(evil, school, employees)).not.toContain('<script>')
    // jumlahPeserta=2, volumePerOrang=3 → 3 halaman (HARI PERTAMA..KETIGA) + pemisah
    const multi = { ...mtg, nominal: 180000, jumlahPeserta: 2, volumePerOrang: 3 } as unknown as Meeting
    const multiHtml = buildPenerimaKonsumsiHtml(multi, school, employees)
    expect(multiHtml).toContain('HARI PERTAMA')
    expect(multiHtml).toContain('HARI KETIGA')
    expect(multiHtml).toContain('print-page-break')
  })

  it('buildDaftarHadirKegiatanHtml (portrait)', () => {
    const html = buildDaftarHadirKegiatanHtml(mtg, school, employees)
    expect(html).toContain('doc-page is-portrait')
    expect(html).toContain('DAFTAR HADIR KEGIATAN')
    expect(html).toContain('NIP/NUPTK')
    expect(html).toContain('Rapat Koordinasi Guru')
    expect(html).toContain('Senin') // fmtHariId 2026-08-24
    expect(html).toContain('Kepala Sekolah,')
  })

  it('buildResumeRapatHtml (notulen + notulis + notice)', () => {
    const html = buildResumeRapatHtml(mtg, school, employees)
    expect(html).toContain('NOTULEN / RESUME RAPAT')
    expect(html).toContain('Disepakati program semester ganjil.')
    expect(html).toContain('GURU SATU') // notulis e1
    expect(html).toContain('Jumlah Peserta')
    const off = { ...mtg, cetakResume: false } as unknown as Meeting
    const withNotice = buildResumeRapatHtml(off, school, employees, undefined, '', true)
    expect(withNotice).toContain('Tidak Ikut Dicetak')
    expect(withNotice).not.toContain('onclick') // tombol inline DOM spjjf tidak di-port
    expect(buildResumeRapatHtml(off, school, employees)).not.toContain('Tidak Ikut Dicetak')
  })

  it('buildDokumentasiKonsumsiHtml (4 grid + placeholder)', () => {
    const html = buildDokumentasiKonsumsiHtml(mtg, school, employees)
    expect(html).toContain('LAMPIRAN DOKUMENTASI KEGIATAN')
    expect(html).toContain('FOTO KEGIATAN — GRID 1')
    expect(html).toContain('kons-print-grid-cap-3')
    expect(html).toContain('doc-photo-grid-2')
    const withPhoto = { ...mtg, photoGrid: [{ dataUrl: 'data:image/png;base64,AAA', caption: 'Foto uji' }] } as unknown as Meeting
    const html2 = buildDokumentasiKonsumsiHtml(withPhoto, school, employees)
    expect(html2).toContain('data:image/png;base64,AAA')
    expect(html2).toContain('Foto uji')
  })

  it('buildKonsumsiPaketHtml = 4 lembar + pemisah halaman', () => {
    const html = buildKonsumsiPaketHtml(mtg, school, employees)
    expect(html).toContain('DAFTAR BUKTI PENERIMA KONSUMSI KEGIATAN')
    expect(html).toContain('DAFTAR HADIR KEGIATAN')
    expect(html).toContain('NOTULEN / RESUME RAPAT')
    expect(html).toContain('LAMPIRAN DOKUMENTASI KEGIATAN')
    expect(html.match(/class="page-break"/g)?.length).toBe(3)
  })

  it('fmtDateId(withDay) + fmtBulanTahun + docPageCss', () => {
    expect(fmtDateId('2026-08-24')).toBe('24 Agustus 2026')
    expect(fmtDateId('2026-08-24', true)).toBe('Senin, 24 Agustus 2026')
    expect(fmtBulanTahun('2026-08-24')).toBe('BULAN AGUSTUS 2026')
    expect(fmtBulanTahun('')).toBe('')
    const css = docPageCss()
    expect(css).toContain('.doc-page')
    expect(css).toContain('.kop-wrap')
    expect(css).toContain('.print-page-break')
    expect(css).toContain('print-color-adjust')
  })
})
