import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import AsikDashboard from './AsikDashboard'
import { getDefaultState, computeDashboardKpi } from '../../asik-core/index'

describe('AsikDashboard (spjjf 5-blok + ASIK glass premium + Bukti Fisik)', () => {
  it('computeDashboardKpi', () => {
    const k = computeDashboardKpi(getDefaultState(), 'all')
    expect(k.appName).toBe('ASIK'); expect(k.kpi.length).toBe(4); expect(k.tindakLanjut.length).toBe(3); expect(k.aksiCepat.length).toBe(4); expect(typeof k.buktiFisik.kelengkapanPct).toBe('number')
  })
  it('renderToString 5 blok + no spjjf real school', () => {
    const html = renderToString(<AsikDashboard state={getDefaultState()} activeMonth="all" />)
    expect(html).toContain('ASIK'); expect(html).toContain('Administrasi Sistem Keuangan'); expect(html).toContain('Analitik Realisasi BKU'); expect(html).not.toContain('Aksi Cepat Operator'); expect(html).toContain('Kategori Pengeluaran Terbesar'); expect(html).toContain('Tindak Lanjut'); expect(html).toContain('Ctrl F'); expect(html).toContain('Bukti Fisik')
    expect(html).not.toContain('CIPTAGUMATI')
  })
})
