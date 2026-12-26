import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import React from 'react'
import {
  toAsikStateFromSpjjf, toAsikStateFromSpj, ensureAsikState, stateToDocumentPackage, stateToPrintHtml,
  LPJ_TEMPLATE_IDS, SPJ_DOC_TYPES, makeEvidence, linkEvidence, type AsikAppStateV1,
} from './index'
import DocumentPackageView from '../components/asik/DocumentPackageView'

describe('Langkah 2 satu store + migrasi + render gabungan + snapshot', () => {
  // spjjf-style appState (read-only) → AsikAppState v1
  const spjjfState = { school: { sekolah: 'SD CONTOH', instansi: 'DINAS', alamat: 'Jl X', kepsekNama: 'K', bendaharaNama: 'B', tahun: '2026' }, paperSize: 'F4', drafts: [], bkuLedger: [], transactions: [], meetings: [], honorPeriods: [], tukangPeriods: [], ekskulPeriods: [], kuotaPeriods: [], transporItems: [], rkas12: {}, pajakItems: [], customArkasRules: [], fiscalWorkspaces: {}, employees: [], vendors: [] }
  const state = toAsikStateFromSpjjf(spjjfState)

  it('migrasi read-only → satu store v1', () => {
    expect(state.schema).toBe('asik.appstate'); expect(state.version).toBe(1); expect((state.school as any).sekolah).toBe('SD CONTOH')
    expect(spjjfState.school.sekolah).toBe('SD CONTOH') // input tidak diubah
  })
  it('my-app spj_* → satu store', () => { const s = toAsikStateFromSpj((k) => (k === 'spj_data_sekolah' ? { sekolah: 'MINE' } : null), ['spj_data_sekolah']); expect((s.school as any).sekolah).toBe('MINE') })
  it('ensureAsikState sanitize', () => { expect(ensureAsikState({}).version).toBe(1) })
  it('katalog gabungan 18 LPJ ∪ paket SPJ', () => { expect(LPJ_TEMPLATE_IDS.length).toBe(18); expect(SPJ_DOC_TYPES.length).toBeGreaterThan(0) })

  const st: AsikAppStateV1 = { ...state, evidence: [makeEvidence({ id:'e', kind:'kwitansi', title:'Kwitansi asli', status:'ada', createdAt:'2026-01-01T00:00:00.000Z', updatedAt:'2026-01-01T00:00:00.000Z' })], evidenceLinks: [linkEvidence('e','transaction','tx-1')] }

  it('stateToDocumentPackage + renderPrintHtml snapshot', () => {
    const pkg = stateToDocumentPackage(st, { docType:'kwitansi', title:'KUITANSI', paperSize:'F4', jumlah:1000000, items:[{nama:'ATK',vol:1,satuan:'paket',harga:1000000}], targetType:'transaction', targetId:'tx-1' })
    expect(pkg.app).toBe('ASIK'); expect(pkg.evidence.length).toBe(1)
    const html = stateToPrintHtml(st, { docType:'kwitansi', title:'KUITANSI', paperSize:'F4', jumlah:1000000, items:[{nama:'ATK',vol:1,satuan:'paket',harga:1000000}], targetType:'transaction', targetId:'tx-1' })
    expect(html).toContain('<!DOCTYPE html>'); expect(html).toContain('Satu Juta Rupiah'); expect(html).toMatchSnapshot()
    // React renderer sama kontrak
    const reactHtml = renderToString(React.createElement(DocumentPackageView, { pkg }))
    expect(reactHtml).toContain('KUITANSI'); expect(reactHtml).toContain('Bukti Fisik')
  })
})
