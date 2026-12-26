// DashboardHome menampilkan ringkasan utama tanpa panel detail analitik ASIK.
import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import DashboardHome from './DashboardHome'
import { ThemeProvider } from '../../contexts/ThemeContext'
import { ToastProvider } from '../../components/ui/Toast'
import { SidebarProvider } from '../../contexts/SidebarContext'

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

describe('DashboardHome — wiring ASIK skema', () => {
  it('render tanpa crash + memuat AsikDashboard', () => {
    const html = render(<DashboardHome />)
    expect(html).not.toContain('mod-dashboard')
    expect(html).toContain('ADMINISTRASI SISTEM KEUANGAN')
    // Blok dashboard dan shortcut navigasi utama tetap tersedia.
    expect(html).toContain('Analitik Realisasi BKU')
    expect(html).not.toContain('Arus Kas')
    expect(html).toContain('Progres Paket Kerja')
    expect(html).toContain('Langkah berikutnya')
    expect(html).toContain('Dana BOSP diterima')
    expect(html).toContain('Rasio realisasi')
    expect(html).toContain('Regulasi BOSP')
    expect(html).not.toContain('Aksi Cepat Operator')
    expect(html).not.toContain('Tindak Lanjut')
    expect(html).not.toContain('Aktivitas Terbaru')
    // Tombol kontrol impor/backup tidak ditampilkan di dashboard.
    // Audit BNU tetap muncul sebagai metrik ringkasan, bukan tombol aksi.
    expect(html).not.toContain('Impor BKU ARKAS')
    expect(html).not.toContain('Audit BNU')
    expect(html).not.toContain('Backup')
    expect(html).not.toContain('Restore')
    expect(html).not.toContain('Reset')
    expect(html).not.toContain('Ctrl F')
    expect(html).not.toContain('Lihat detail analitik')
    // hero lama tetap ada (ASIK greeting)
    expect(html).toContain('Selamat')
  })

  it('tanpa data BKU → KPI tampil 0 / placeholder, bukan error', () => {
    const html = render(<DashboardHome />)
    expect(html).toContain('Belum ada data realisasi bulanan')
    expect(html).not.toContain('undefined')
  })

  it('tidak merender input file tersembunyi untuk kontrol backup/restore', () => {
    const html = render(<DashboardHome />)
    expect(html).not.toContain('type="file"')
    expect(html).not.toContain('application/json')
  })
})
