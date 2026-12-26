import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import React from 'react'
import { readAsikState, buildAsikDocument, renderAsikDocumentHtml, renderAsikStateHtml } from './renderAsikDocument'
import DocumentPackageView from '../components/asik/DocumentPackageView'

function makeHelper(seed) {
  const store = new Map(Object.entries(seed))
  return { get: (k, d = null) => (store.has(k) ? store.get(k) : d), set: (k, v) => { store.set(k, v); return true }, remove: (k) => { store.delete(k) }, _store: store }
}

describe('Langkah 4 my-app konsumsi asik-core read-only', () => {
  const helper = makeHelper({ data_sekolah: { sekolah: 'SD CONTOH', kepsekNama: 'K', bendaharaNama: 'B' }, kertas: 'F4' })
  const keys = ['spj_data_sekolah', 'spj_kertas']

  it('readAsikState read-only (tidak tulis/hapus spj_*)', () => {
    const before = helper._store.size
    const s = readAsikState(helper, keys)
    expect(s.version).toBe(1); expect(s.school.sekolah).toBe('SD CONTOH'); expect(helper._store.size).toBe(before); expect(helper._store.has('data_sekolah')).toBe(true)
  })
  it('buildAsikDocument → DocumentPackage + DocumentPackageView', () => {
    const pkg = buildAsikDocument(helper, keys, { docType: 'kwitansi', title: 'KUITANSI', jumlah: 1000000 })
    expect(pkg.app).toBe('ASIK'); expect(renderToString(React.createElement(DocumentPackageView, { pkg }))).toContain('KUITANSI')
  })
  it('renderAsikDocumentHtml + renderAsikStateHtml', () => {
    const html = renderAsikDocumentHtml(helper, keys, { docType: 'kwitansi', title: 'KUITANSI', jumlah: 1000000 })
    expect(html).toContain('<!DOCTYPE html>'); expect(html).toContain('Satu Juta Rupiah')
    expect(renderAsikStateHtml(readAsikState(helper, keys), { docType: 'x', title: 'T' })).toContain('<!DOCTYPE html>')
  })
})
