// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AsikAnalyticsPage from './AsikAnalyticsPage'
import { ThemeProvider } from '../../contexts/ThemeContext'
import { ToastProvider } from '../../components/ui/Toast'
import { SidebarProvider } from '../../contexts/SidebarContext'

afterEach(() => cleanup())

describe('AsikAnalyticsPage', () => {
  it('renders detailed ASIK analytics and follow-up outside the dashboard home', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard/analitik']}>
        <ThemeProvider>
          <ToastProvider>
            <SidebarProvider><AsikAnalyticsPage /></SidebarProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>,
    )
    expect(screen.getAllByRole('heading', { name: 'Analitik & Tindak Lanjut' })).toHaveLength(2)
    expect(screen.getByText('Analitik Realisasi BKU')).toBeTruthy()
    expect(screen.getByText(/Tindak Lanjut & Kelengkapan/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /Cari Cepat/ }).length).toBeGreaterThan(0)
  })
})
