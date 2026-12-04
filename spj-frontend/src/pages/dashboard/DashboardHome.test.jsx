// ASIK — DashboardHome: wiring skema (liveState → AsikDashboard + Ctrl+K + backup) tidak crash.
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
    expect(html).toContain('mod-dashboard')
    expect(html).toContain('Administrasi Bukti Fisik')
    // blok dashboard 5-blok spjjf
    expect(html).toContain('Analitik Realisasi BKU')
    expect(html).toContain('Aksi Cepat Operator')
    expect(html).toContain('Tindak Lanjut')
    // strip kontrol + tombol aksi nyata
    expect(html).toContain('Impor BKU ARKAS')
    expect(html).toContain('Backup')
    expect(html).toContain('Restore')
    expect(html).toContain('Ctrl K')
    // hero lama tetap ada (ASIK greeting)
    expect(html).toContain('Selamat')
  })

  it('tanpa data BKU → KPI tampil 0 / placeholder, bukan error', () => {
    const html = render(<DashboardHome />)
    expect(html).toContain('0 Baris')
    expect(html).not.toContain('undefined')
  })

  it('input restore tersembunyi ada (untuk tombol Restore)', () => {
    const html = render(<DashboardHome />)
    expect(html).toContain('type="file"')
    expect(html).toContain('application/json')
  })
})
