// ASIK — port spjjf honor-docs.js (Daftar, Rekap, Ekskul Jadwal/Foto) + pay-mode config → HTML render.
import { describe, it, expect } from 'vitest'
import {
  getPayModeConfig, HONOR_MODE_EMPTY_LABEL, getHonorPeriodMonthKey, getFilteredPeriodsByMode,
  buildHonorDaftarDocHtml, buildHonorRekapDocHtml,
  buildEkskulJadwalDocHtml, buildEkskulFotoDocHtml,
  buildHonorKwitansiDocHtml,
  getMonthKeyFromLabel,
  type HonorPeriod, type HonorRecipient, type School, type Employee,
} from './index'

const school: School = {
  sekolah: 'SD CONTOH', instansi: 'PEMERINTAH KABUPATEN\nDINAS PENDIDIKAN',
  alamat: 'Jl X No 1', kepsekNama: 'KS', bendaharaNama: 'BEND',
  kecamatan: 'LEMBANG', kota: 'BANDUNG BARAT', tahun: '2026', sumberDana: 'BOS APBN',
} as School

const employees: Employee[] = [
  { id: 'e1', nama: 'GURU SATU', nip: '111', jabatan: 'GURU', hadir: true },
  { id: 'e3', nama: 'KS TIGA', nip: '333', jabatan: 'KEPALA SEKOLAH', hadir: true },
]

const recs: HonorRecipient[] = [
  { id: 'r1', aktif: true, nama: 'GURU SATU', nuptk: 'NUPTK1', jabatan: 'GURU', volume: 10, satuan: 'Jam', tarif: 5000, pphPersen: 5 },
  { id: 'r2', aktif: true, nama: 'GURU DUA', nuptk: 'NUPTK2', jabatan: 'GURU', volume: 8, satuan: 'Jam', tarif: 5000 },
  { id: 'r3', aktif: false, nama: 'NONAKTIF', nuptk: 'X', jabatan: 'GURU', volume: 1, satuan: 'Jam', tarif: 1000 },
]

const per: HonorPeriod = {
  id: 'p1', bulanKey: '2026-08', bulanTahun: 'Agustus 2026', nomorBnu: 'BNU-H1',
  kodeRekening: '5.1.02.02.01.0013', program: '01 Honorarium', uraian: 'Honor Guru Bulan Agustus',
  tanggal: '2026-08-25', tanggalLunas: '2026-08-26', recipients: recs,
} as HonorPeriod

describe('GASS port spjjf honor-docs.js (daftar/rekap/ekskul)', () => {
  it('getPayModeConfig: 4 mode + fallback guru + label kosong', () => {
    expect(getPayModeConfig('tukang').recKey).toBe('tukangRecipients')
    expect(getPayModeConfig('tukang').docTitleDaftar).toContain('UPAH TUKANG')
    expect(getPayModeConfig('ekskul').periodKey).toBe('ekskulPeriods')
    expect(getPayModeConfig('kuota').colId).toBe('No. HP / Provider')
    expect(getPayModeConfig(null).mode).toBe('guru')
    expect(getPayModeConfig('ngawur' as string).mode).toBe('guru')
    expect(getPayModeConfig('guru').docTitleRekapPlain).toBe('REKAPITULASI PEMBAYARAN HONORARIUM GURU & TENDIK HONORER')
    expect(HONOR_MODE_EMPTY_LABEL.tukang).toBe('upah tukang')
  })

  it('getHonorPeriodMonthKey + getFilteredPeriodsByMode + getMonthKeyFromLabel', () => {
    expect(getMonthKeyFromLabel('Agustus 2026')).toBe('2026-08')
    expect(getMonthKeyFromLabel('2026-08')).toBe('2026-08')
    expect(getMonthKeyFromLabel('')).toBe('')
    expect(getHonorPeriodMonthKey(per)).toBe('2026-08')
    expect(getHonorPeriodMonthKey({ id: 'x', bulanTahun: 'Juli 2026' } as HonorPeriod)).toBe('2026-07')
    expect(getHonorPeriodMonthKey({ id: 'y', tanggal: '2026-09-02' } as HonorPeriod)).toBe('2026-09')

    const periods = [per, { id: 'p2', bulanKey: '2026-07' } as HonorPeriod]
    expect(getFilteredPeriodsByMode(periods, 'guru', 'all')).toHaveLength(2)
    expect(getFilteredPeriodsByMode(periods, 'guru', '2026-08')).toHaveLength(1)
    expect(getFilteredPeriodsByMode(periods, 'guru', undefined)).toHaveLength(2)
  })

  it('buildHonorDaftarDocHtml (landscape, kolom mode, JUMLAH, terbilang)', () => {
    const html = buildHonorDaftarDocHtml(per, school, employees, { recipientsFallback: recs })
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('DAFTAR PENERIMAAN HONORARIUM GURU DAN TENAGA KEPENDIDIKAN HONORER')
    expect(html).toContain('BULAN AGUSTUS 2026')
    expect(html).toContain('BNU-H1')
    expect(html).toContain('NUPTK/NIK')
    expect(html).toContain('GURU SATU')
    expect(html).not.toContain('NONAKTIF')
    // r1: 10×5000=50.000, pph 5% = 2.500 → netto 47.500; r2: 8×5000=40.000 → total bruto 90.000
    expect(html).toContain('90.000')
    expect(html).toContain('2.500')
    expect(html).toContain('87.500')
    expect(html).toContain('Terbilang:')
    expect(html).toContain('Dibayar Lunas Tgl. 26 Agustus 2026')
  })

  it('buildHonorDaftarDocHtml mode tukang (judul + kolom berbeda) + escape', () => {
    const html = buildHonorDaftarDocHtml(per, school, employees, { mode: 'tukang', recipientsFallback: recs })
    expect(html).toContain('DAFTAR PENERIMAAN UPAH TUKANG / TENAGA KERJA PEMELIHARAAN SEKOLAH')
    expect(html).toContain('NIK / Ket')
    expect(html).toContain('Upah Satuan (Rp)')

    const evil = { ...per, uraian: '<img src=x onerror=alert(1)>' } as HonorPeriod
    expect(buildHonorDaftarDocHtml(evil, school, employees)).not.toContain('<img src=x')
  })

  it('buildHonorRekapDocHtml (periode kosong + baris + TOTAL + label bulan aktif)', () => {
    const kosong = buildHonorRekapDocHtml([], school, employees, { mode: 'ekskul' })
    expect(kosong).toContain('Belum ada periode honor pembina ekskul pada bulan ini.')

    const periods = [per, { id: 'p2', bulanKey: '2026-08', bulanTahun: 'Agustus 2026 (2)', nomorBnu: 'BNU-H2', uraian: 'Honor Gel2', tanggalLunas: '2026-08-28', recipients: [recs[0]] } as HonorPeriod]
    const html = buildHonorRekapDocHtml(periods, school, employees, { activeMonth: '2026-08', recipientsFallback: recs })
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('REKAPITULASI PEMBAYARAN HONORARIUM GURU &amp; TENDIK HONORER')
    expect(html).toContain('2 PERIODE PEMBAYARAN - AGUSTUS 2026')
    expect(html).toContain('BNU-H1')
    expect(html).toContain('BNU-H2')
    expect(html).toContain('TOTAL')
    expect(html).toContain('140.000') // 90.000 + 50.000

    // bulan berbeda → kosong
    const lain = buildHonorRekapDocHtml(periods, school, employees, { activeMonth: '2026-09' })
    expect(lain).toContain('Belum ada periode honorarium pada bulan ini.')
  })

  it('buildEkskulJadwalDocHtml (rekap kehadiran per pembina)', () => {
    const jadwal = {
      ...per,
      schedules: [
        { tanggal: '2026-08-03', waktu: '07:00', bidang: 'Pramuka', pembinaNama: 'BINA SATU', materi: 'Peraturan Baris', jumlahSiswa: 20, status: 'Hadir' },
        { tanggal: '2026-08-10', waktu: '07:00', bidang: 'Pramuka', pembinaNama: 'BINA SATU', materi: 'Peta', jumlahSiswa: 18, status: 'Izin' },
        { tanggal: '2026-08-17', waktu: '15:00', bidang: 'Tari', pembinaNama: 'BINA DUA', materi: 'Rampak', jumlahSiswa: 12, status: 'Hadir' },
      ],
    } as unknown as HonorPeriod
    const html = buildEkskulJadwalDocHtml(jadwal, school, employees)
    expect(html).toContain('doc-page is-landscape')
    expect(html).toContain('JADWAL DAN DAFTAR KEHADIRAN PEMBINA EKSTRAKURIKULER')
    expect(html).toContain('Pramuka')
    expect(html).toContain('BINA SATU')
    expect(html).toContain('REKAPITULASI KEHADIRAN BULAN AGUSTUS 2026')
    expect(html).toContain('50') // total siswa 20+18+12
    expect(html).toContain('2/3') // hadir
    expect(html).toContain('BINA SATU (Pramuka: 1/2 Hadir)')
    expect(html).toContain('BINA DUA (Tari: 1/1 Hadir)')

    const kosong = buildEkskulJadwalDocHtml(per, school, employees)
    expect(kosong).toContain('Belum ada jadwal kehadiran pembina pada periode ini.')
  })

  it('buildEkskulFotoDocHtml (foto data-URL + placeholder kosong + escape)', () => {
    const denganFoto = {
      ...per,
      photoLayout: '2',
      photos: [
        { dataUrl: 'data:image/png;base64,AAA', caption: 'Foto A', bidang: 'Pramuka', pembina: 'BINA SATU', tanggal: '2026-08-03' },
        { dataUrl: 'data:image/png;base64,BBB', caption: '<script>alert(1)</script>', bidang: 'Tari', pembina: 'BINA DUA', tanggal: '2026-08-10' },
      ],
    } as unknown as HonorPeriod
    const html = buildEkskulFotoDocHtml(denganFoto, school, employees, { recipientsFallback: recs })
    expect(html).toContain('doc-page is-portrait')
    expect(html).toContain('DOKUMENTASI FOTO KEGIATAN EKSTRAKURIKULER')
    expect(html).toContain('data:image/png;base64,AAA')
    expect(html).toContain('Foto A')
    expect(html).not.toContain('<script>')
    expect(html).toContain('GURU SATU (GURU)')

    const tanpaFoto = buildEkskulFotoDocHtml(per, school, employees, { recipientsFallback: recs })
    expect(tanpaFoto).toContain('FOTO KEGIATAN EKSTRAKURIKULER 1')
    expect(tanpaFoto).toContain('Upload foto di Bagian H')
    expect(tanpaFoto).not.toContain('data:image/')
  })

  it('kwitansi (honorPrint) tetap terhubung ke mode config', () => {
    const html = buildHonorKwitansiDocHtml(per, school, employees, recs)
    expect(html).toContain('K W I T A N S I')
    expect(html).toContain('87.500') // netto totals
    expect(getPayModeConfig('guru').periodKey).toBe('honorPeriods')
  })
})
