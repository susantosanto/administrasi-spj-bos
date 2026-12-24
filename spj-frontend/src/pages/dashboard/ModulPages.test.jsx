// ASIK — wiring halaman modul Konsumsi / Honor / Transpor: storage → builder asik-core → render.
// storageHelper di-mock jadi memory-store agar bisa seed data tanpa localStorage (env test = node).
import { describe, it, expect, beforeEach, vi } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import KonsumsiPage from './KonsumsiPage'
import HonorPage from './HonorPage'
import TransporPage from './TransporPage'
import DayaSerapPage from './DayaSerapPage'
import { ThemeProvider } from '../../contexts/ThemeContext'
import { ToastProvider } from '../../components/ui/Toast'
import { SidebarProvider } from '../../contexts/SidebarContext'

const mem = vi.hoisted(() => ({}))
vi.mock('../../utils/storageHelper', () => ({
  default: {
    get: (k, d = null) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : d),
    set: (k, v) => { mem[k] = v; return true },
    remove: (k) => { delete mem[k] },
  },
}))

const render = (ui) =>
  renderToString(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ThemeProvider>
        <ToastProvider>
          <SidebarProvider>{ui}</SidebarProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  )

beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k]
})

describe('Halaman modul ASIK — storage → builder → render', () => {
  it('KonsumsiPage: data seed → dokumen Bukti Penerima tampil', () => {
    mem['asik_meetings'] = [{
      id: 'm1', tanggal: '2026-08-20', bulanKey: '2026-08', nomorBnu: 'BNU-K1',
      agenda: 'Rapat Koordinasi', nominal: 300000, jumlahPeserta: 10, volumePerOrang: 1,
    }]
    const html = render(<KonsumsiPage />)
    expect(html).toContain('Konsumsi Kegiatan')
    expect(html).toContain('DAFTAR BUKTI PENERIMA KONSUMSI KEGIATAN')
    expect(html).toContain('BNU-K1')
    expect(html).toContain('Paket Lengkap')
    expect(html).not.toContain('undefined')
  })

  it('KonsumsiPage: tanpa data → ajakan tambah, bukan crash', () => {
    const html = render(<KonsumsiPage />)
    expect(html).toContain('belum ada data')
    expect(html).toContain('+ Tambah')
  })

  it('HonorPage: seed periode guru → Daftar Penerima tampil + tab mode', () => {
    mem['asik_honor'] = {
      periods: {
        guru: [{
          id: 'p1', bulanKey: '2026-08', bulanTahun: 'Agustus 2026', nomorBnu: 'BNU-H1',
          uraian: 'Honor Agustus', tanggal: '2026-08-25', tanggalLunas: '2026-08-26',
          recipients: [{ id: 'r1', aktif: true, nama: 'GURU SATU', nuptk: 'NUPTK1', jabatan: 'GURU', volume: 10, satuan: 'Jam', tarif: 5000 }],
        }],
        tukang: [], ekskul: [], kuota: [],
      },
      recipients: { guru: [], tukang: [], ekskul: [], kuota: [] },
    }
    const html = render(<HonorPage />)
    expect(html).toContain('Honor Guru/Tendik')
    expect(html).toContain('DAFTAR PENERIMAAN HONORARIUM GURU DAN TENAGA KEPENDIDIKAN HONORER')
    expect(html).toContain('GURU SATU')
    expect(html).toContain('Upah Tukang')
    expect(html).not.toContain('undefined')
  })

  it('HonorPage: tanpa data → ajakan tambah periode', () => {
    const html = render(<HonorPage />)
    expect(html).toContain('Belum ada periode')
    expect(html).toContain('+ Periode')
  })

  it('TransporPage: seed item → Dokumen Bukti Transpor tampil + tab Rekap Pajak', () => {
    mem['asik_transpor'] = [{
      id: 't1', tanggal: '2026-08-20', tanggalKembali: '2026-08-21', bulanKey: '2026-08',
      nomorBnu: 'BNU-T1', kegiatan: 'Transpor Rapat', tempatTujuan: 'Kab. Bandung Barat',
      participants: [{ id: 'p1', nama: 'GURU SATU', jabatan: 'GURU', volume: 1, tarif: 75000 }],
    }]
    const html = render(<TransporPage />)
    expect(html).toContain('Transpor &amp; SPPD')
    expect(html).toContain('DAFTAR BUKTI PENERIMA TRANSPOR PERJALANAN DINAS')
    expect(html).toContain('BNU-T1')
    expect(html).toContain('Rekap Pajak')
    expect(html).toContain('orang · Rp')
    expect(html).not.toContain('undefined')
  })

  it('TransporPage: tanpa data → ajakan tambah', () => {
    const html = render(<TransporPage />)
    expect(html).toContain('Belum ada data transpor')
    expect(html).toContain('+ Tambah')
  })

  it('DayaSerapPage: default → KLOP + tabel 12 komponen + dokumen daya serap', () => {
    const html = render(<DayaSerapPage />)
    expect(html).toContain('Daya Serap 12 Komponen')
    expect(html).toContain('12 Komponen Juknis BOSP')
    expect(html).toContain('100,00% KLOP')
    expect(html).toContain('Validasi Pagu RKAS')
    expect(html).toContain('Pos 02 Buku &amp; Perpustakaan')
    expect(html).toContain('Pembayaran honor')
    expect(html).toContain('Jumlah Total 12 Komponen')
    expect(html).toContain('DAYA SERAP ANGGARAN BIAYA BOSP')
    expect(html).toContain('Reset 2026')
    expect(html).not.toContain('undefined')
  })

  it('DayaSerapPage: seed pagu tak klop → kartu peringatan + sisa negatif', () => {
    mem['asik_rkas12'] = {
      pagu: 200000000,
      sourceLabel: 'RKAS Hasil Edit Manual',
      items: [{ kode: '12', uraian: 'Pembayaran honor', operasi: 65000000, modal: 0, rincian: '' }],
    }
    const html = render(<DayaSerapPage />)
    expect(html).toContain('RKAS Hasil Edit Manual')
    expect(html).toContain('Selisih Rp 135.000.000') // total RKAS 65.000.000 vs pagu 200.000.000
    expect(html).toContain('32,50%')
    expect(html).toContain('Melebihi batas maksimal 20% honorarium sekolah negeri.')
    expect(html).toContain('65.000.000') // operasi pos 12 terpasang
    expect(html).not.toContain('undefined')
  })
})
