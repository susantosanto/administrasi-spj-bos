// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach } from 'vitest'
import BkuAnalyticsPanel from './BkuAnalyticsPanel'

const sampleState = {
  bkuLedger: [
    { id: 'jan-1', bulanKey: '2026-01', rowType: 'belanja', pengeluaran: 120000, kategori: 'spj' },
    { id: 'jan-2', bulanKey: '2026-01', rowType: 'belanja', pengeluaran: 80000, kategori: 'konsumsi' },
    { id: 'feb-1', bulanKey: '2026-02', rowType: 'belanja', pengeluaran: 300000, kategori: 'spj' },
    { id: 'feb-income', bulanKey: '2026-02', rowType: 'terima_dana', penerimaan: 5000000, pengeluaran: 0 },
  ],
  drafts: [
    { id: 'draft-jan', bulanKey: '2026-01', jumlah: 120000, kategori: 'spj' },
    { id: 'draft-feb', bulanKey: '2026-02', jumlah: 300000, kategori: 'spj' },
  ],
  transactions: [{ id: 'tx-jan', bulanKey: '2026-01' }, { id: 'tx-feb', bulanKey: '2026-02' }],
}

afterEach(() => cleanup())

describe('BkuAnalyticsPanel', () => {
  it('renders monthly BKU bars and summary metrics without double-counting drafts', () => {
    render(<BkuAnalyticsPanel state={sampleState} activeMonth="all" />)
    expect(screen.getByRole('heading', { name: 'Analitik Realisasi BKU' })).toBeTruthy()
    expect(screen.getByText('Total Belanja BKU')).toBeTruthy()
    expect(screen.getByText('Rp 500.000')).toBeTruthy()
    expect(screen.getByText('2 Bulan')).toBeTruthy()
  })

  it('switches to category view and uses categorized ledger rows', () => {
    render(<BkuAnalyticsPanel state={sampleState} activeMonth="all" />)
    fireEvent.click(screen.getByRole('tab', { name: 'Per Kategori' }))
    expect(screen.getByText('Belanja Barang/Jasa (SPJ)')).toBeTruthy()
    expect(screen.getByText('Konsumsi & Rapat')).toBeTruthy()
    expect(screen.getByText('Rp 80.000')).toBeTruthy()
  })

  it('selecting a month changes dashboard scope and navigates to BKU', () => {
    const onMonthChange = vi.fn()
    const onNavigate = vi.fn()
    render(<BkuAnalyticsPanel state={sampleState} activeMonth="all" onMonthChange={onMonthChange} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByRole('button', { name: /Buka BKU Januari 2026/ }))
    expect(onMonthChange).toHaveBeenCalledWith('2026-01')
    expect(onNavigate).toHaveBeenCalledWith('bku')
  })
})
