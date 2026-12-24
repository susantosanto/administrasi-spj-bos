// ASIK — Test INTERAKSI KLIK halaman baru (jsdom + Testing Library).
// Verifikasi nyata di luar renderToString: klik tab/lembar/mode, ubah input,
// dan pastikan state + storage + pratinjau dokumen ikut berubah.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import KonsumsiPage from './KonsumsiPage'
import HonorPage from './HonorPage'
import TransporPage from './TransporPage'
import DayaSerapPage from './DayaSerapPage'
import BKUPage from './BKUPage'
import PengaturanPage from './PengaturanPage'
import { ThemeProvider } from '../../contexts/ThemeContext'
import { ToastProvider } from '../../components/ui/Toast'
import { SidebarProvider } from '../../contexts/SidebarContext'
import { LoadingProvider } from '../../contexts/LoadingContext'

const mem = vi.hoisted(() => ({}))
vi.mock('../../utils/storageHelper', () => ({
  default: {
    get: (k, d = null) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : d),
    set: (k, v) => { mem[k] = v; return true },
    remove: (k) => { delete mem[k] },
    getAll: () => ({ ...mem }),
  },
}))

const renderUi = (ui) =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ThemeProvider>
        <ToastProvider>
          <SidebarProvider>
            <LoadingProvider>{ui}</LoadingProvider>
          </SidebarProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  )

beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k]
})
afterEach(cleanup)

describe('Interaksi klik — PengaturanPage', () => {
  it('aksi Backup/Restore/Reset bekerja dan toggle SIPLAH tersimpan', async () => {
    const originalCreateObjectURL = URL.createObjectURL
    const originalRevokeObjectURL = URL.revokeObjectURL
    URL.createObjectURL = vi.fn(() => 'blob:test-backup')
    URL.revokeObjectURL = vi.fn()
    const clickAnchor = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const view = renderUi(<PengaturanPage />)
    fireEvent.click(screen.getByRole('button', { name: /Data Master/ }))
    const siplahToggle = document.querySelector('button.w-14.h-7')
    expect(siplahToggle).toBeTruthy()
    fireEvent.click(siplahToggle)
    expect(mem.pbj_mode).toBe('siplah')
    cleanup()

    mem.pbj_mode = 'siplah'
    renderUi(<PengaturanPage />)
    fireEvent.click(screen.getByRole('button', { name: /Data Master/ }))
    expect(document.querySelector('button.w-14.h-7').className).toContain('bg-primary')
    cleanup()

    const settingsView = renderUi(<PengaturanPage />)
    fireEvent.click(screen.getByRole('button', { name: /Backup & Restore/ }))
    fireEvent.click(screen.getByRole('button', { name: /Export Semua Data/ }))
    expect(settingsView.container.textContent).toContain('Backup dibuat: ASIK-backup-')
    expect(settingsView.container.querySelector('a[download^="ASIK-backup-"]')).toBeNull()

    const restoreInput = document.querySelector('input[type="file"]')
    const backup = new File([JSON.stringify({ kind: 'storage-backup', data: { notes: ['dipulihkan'] } })], 'backup.json', { type: 'application/json' })
    window.confirm = vi.fn(() => true)
    fireEvent.change(restoreInput, { target: { files: [backup] } })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mem.notes).toEqual(['dipulihkan'])
    expect(screen.getByText(/Restore selesai: 1 key/)).toBeTruthy()

    window.confirm = vi.fn(() => true)
    fireEvent.click(screen.getByRole('button', { name: /Reset Semua Data/ }))
    expect(mem.notes).toBeUndefined()
    expect(screen.getByText(/Reset selesai/)).toBeTruthy()
    clickAnchor.mockRestore()
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
  })
})

describe('Interaksi klik — DayaSerapPage', () => {
  it('toggle mode RKAS → BKU mengubah pratinjau dokumen', () => {
    const view = renderUi(<DayaSerapPage />)
    expect(screen.getByRole('tab', { name: 'RKAS' }).getAttribute('aria-selected')).toBe('true')
    expect(view.container.textContent).not.toContain('(BERDASARKAN REALISASI BKU TERIMPOR)')

    fireEvent.click(screen.getByRole('tab', { name: 'BKU' }))
    expect(screen.getByRole('tab', { name: 'BKU' }).getAttribute('aria-selected')).toBe('true')
    expect(view.container.textContent).toContain('(BERDASARKAN REALISASI BKU TERIMPOR)')
    expect(mem['asik_rkas12'].viewMode).toBe('bku')
  })

  it('edit operasi pos 12 → status klop berubah + tersimpan; Reset mengembalikan default', () => {
    const view = renderUi(<DayaSerapPage />)
    expect(view.container.textContent).toContain('100,00% KLOP')

    // ubah operasi pos 12 (29.200.000 → 30.000.000): total jadi 163.040.000 (selisih +800.000)
    fireEvent.change(screen.getByDisplayValue('29200000'), { target: { value: '30000000' } })
    expect(view.container.textContent).toContain('100,49%')
    expect(view.container.textContent).toContain('Selisih terhadap Pagu: +Rp 800.000')
    expect(view.container.textContent).toContain('RKAS Disesuaikan Manual')
    expect(mem['asik_rkas12'].items.find((i) => i.kode === '12').operasi).toBe(30000000)

    // Reset (confirm dibuat stub) → kembali KLOP + nilai awal
    window.confirm = vi.fn(() => true)
    fireEvent.click(screen.getByText('Reset 2026'))
    expect(window.confirm).toHaveBeenCalled()
    expect(view.container.textContent).toContain('100,00% KLOP')
    expect(screen.getByDisplayValue('29200000')).toBeTruthy()
    expect(mem['asik_rkas12'].pagu).toBe(162240000)
  })
})

describe('Interaksi klik — KonsumsiPage', () => {
  it('+ Tambah membuat data baru; isi Nomor BNU langsung tampil di pratinjau', () => {
    const view = renderUi(<KonsumsiPage />)
    expect(view.container.textContent).toContain('Belum ada data konsumsi')

    fireEvent.click(screen.getByRole('button', { name: '+ Tambah' }))
    expect(mem['asik_meetings']).toHaveLength(1)
    expect(view.container.textContent).toContain('DAFTAR BUKTI PENERIMA KONSUMSI KEGIATAN')

    fireEvent.change(screen.getByPlaceholderText('BNU-…'), { target: { value: 'BNU-999' } })
    expect(view.container.textContent).toContain('BNU-999')
    expect(mem['asik_meetings'][0].nomorBnu).toBe('BNU-999')
  })
})

describe('Interaksi klik — TransporPage', () => {
  it('ganti lembar Bukti → SPPD mengganti dokumen pratinjau', () => {
    mem['asik_transpor'] = [{
      id: 't1', tanggal: '2026-08-20', tanggalKembali: '2026-08-21', bulanKey: '2026-08',
      nomorBnu: 'BNU-T1', kegiatan: 'Transpor Rapat', tempatTujuan: 'Kab. Bandung Barat',
      participants: [{ id: 'p1', nama: 'GURU SATU', jabatan: 'GURU', volume: 1, tarif: 75000 }],
    }]
    const view = renderUi(<TransporPage />)
    expect(view.container.textContent).toContain('DAFTAR BUKTI PENERIMA TRANSPOR PERJALANAN DINAS')

    fireEvent.click(screen.getByRole('button', { name: /^SPPD$/ }))
    expect(view.container.textContent).toContain('SURAT PERINTAH PERJALANAN DINAS')
    expect(view.container.textContent).not.toContain('DAFTAR BUKTI PENERIMA TRANSPOR PERJALANAN DINAS')
  })
})

describe('Interaksi klik — HonorPage', () => {
  it('ganti mode Guru → Upah Tukang; + Periode membuat dokumen mode baru', () => {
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
    const view = renderUi(<HonorPage />)
    expect(view.container.textContent).toContain('DAFTAR PENERIMAAN HONORARIUM GURU DAN TENAGA KEPENDIDIKAN HONORER')

    fireEvent.click(screen.getByRole('button', { name: /Upah Tukang/ }))
    expect(view.container.textContent).toContain('Belum ada periode')
    expect(view.container.textContent).not.toContain('DAFTAR PENERIMAAN HONORARIUM GURU DAN TENAGA KEPENDIDIKAN HONORER')

    fireEvent.click(screen.getByRole('button', { name: /^\+ Periode$/ }))
    expect(mem['asik_honor'].periods.tukang).toHaveLength(1)
    expect(view.container.textContent).toContain('DAFTAR PENERIMAAN UPAH TUKANG / TENAGA KERJA PEMELIHARAAN SEKOLAH')
  })
})

describe('Interaksi klik — BKUPage tab Buku Pembantu', () => {
  it('buka tab Buku Pembantu; ganti jenis → Berita Acara Kas', () => {
    const view = renderUi(<BKUPage />)
    expect(view.container.textContent).not.toContain('Buku Pembantu & Berita Acara Kas')

    fireEvent.click(screen.getByRole('tab', { name: /Buku Pembantu/ }))
    expect(view.container.textContent).toContain('Buku Pembantu & Berita Acara Kas')
    expect(view.container.textContent).toContain('Belum ada baris BKU tahun')

    // tanpa ledger: pratinjau kosong (emptyText), lalu ganti jenis ke BA Kas
    fireEvent.click(screen.getByRole('button', { name: 'Berita Acara Kas' }))
    expect(mem['buku_pembantu_cfg'].jenisBuku).toBe('bakas')
    expect(screen.getByRole('button', { name: 'Berita Acara Kas' }).className).toContain('bg-primary')
  })
})
