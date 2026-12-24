// ASIK — Command Palette (Ctrl+K): render + daftar rute nyata.
import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import AsikCommandPalette, { ASIK_COMMANDS } from './AsikCommandPalette'

const routes = [
  '/', '/login', '/daftar', '/pratinjau',
  '/dashboard', '/dashboard/data-sekolah', '/dashboard/pejabat-sekolah', '/dashboard/data-guru',
  '/dashboard/bku', '/dashboard/dokumen-lpj', '/dashboard/dokumen-kelengkapan',
  '/dashboard/realisasi', '/dashboard/instrumen', '/dashboard/nomor-surat',
  '/dashboard/template-surat', '/dashboard/kode-referensi', '/dashboard/catatan',
  '/dashboard/pengaturan',
  '/dashboard/konsumsi', '/dashboard/honor', '/dashboard/transpor',
  '/dashboard/daya-serap',
]

describe('AsikCommandPalette (Ctrl+K)', () => {
  it('tidak render saat tertutup', () => {
    expect(renderToString(<AsikCommandPalette open={false} />)).toBe('')
  })

  it('render dialog + input saat terbuka', () => {
    const html = renderToString(<AsikCommandPalette open={true} />)
    expect(html).toContain('role="dialog"')
    expect(html).toContain('Cari halaman')
    expect(html).toContain('Dashboard ASIK')
    expect(html).toContain('Esc')
    expect(html).toContain('↑↓')
  })

  it('semua perintah menunjuk rute yang ADA di App.jsx', () => {
    for (const c of ASIK_COMMANDS) {
      expect(routes, `rute ${c.id} = ${c.path} tidak ada di App.jsx`).toContain(c.path)
    }
  })

  it('id unik, punya label/hint/icon/group', () => {
    const ids = ASIK_COMMANDS.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const c of ASIK_COMMANDS) {
      expect(c.label.length).toBeGreaterThan(0)
      expect(c.hint.length).toBeGreaterThan(0)
      expect(c.icon.length).toBeGreaterThan(0)
      expect(c.group.length).toBeGreaterThan(0)
    }
  })

  it('mencakup halaman inti (BKU, LPJ/SPJ, kelengkapan, master, pengaturan)', () => {
    const paths = ASIK_COMMANDS.map((c) => c.path)
    expect(paths).toContain('/dashboard/bku')
    expect(paths).toContain('/dashboard/dokumen-lpj')
    expect(paths).toContain('/dashboard/dokumen-kelengkapan')
    expect(paths).toContain('/dashboard/pengaturan')
    expect(paths).toContain('/dashboard/data-sekolah')
  })
})
