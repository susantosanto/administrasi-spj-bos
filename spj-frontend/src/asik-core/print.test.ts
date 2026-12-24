import { describe, it, expect } from 'vitest'
import { buildDocumentPackage, renderPrintHtml, pageCss, PAPER_DIMENSIONS, makeEvidence, DOC_CATALOG } from './index'

describe('Fase 13c render tunggal + kertas + snapshot', () => {
  const school = { sekolah: 'SD CONTOH', instansi: 'DINAS PENDIDIKAN', alamat: 'Jl. X', kepsekNama: 'K', bendaharaNama: 'B', bendaharaNip: '1' }
  const pkg = buildDocumentPackage({ docType: 'kwitansi', templateId: 'honor_guru', title: 'KUITANSI', school, paperSize: 'F4', orientation: 'portrait', jumlah: 1000000, items: [{ nama: 'ATK', vol: 1, satuan: 'paket', harga: 1000000 }], evidence: [makeEvidence({ id:'e', kind:'kwitansi', title:'Kwitansi asli', status:'ada', createdAt:'2026-01-01T00:00:00.000Z', updatedAt:'2026-01-01T00:00:00.000Z' })], nomorSurat: '400/1' })

  it('PAPER_DIMENSIONS F4/A4/Legal/Letter', () => { expect(Object.keys(PAPER_DIMENSIONS)).toEqual(['F4','A4','Legal','Letter']); expect(PAPER_DIMENSIONS.F4.portrait).toBe('215mm 330mm') })
  it('katalog 18 LPJ ∪ paket SPJ', () => { expect(DOC_CATALOG.lpj.length).toBe(18); expect(DOC_CATALOG.spj.length).toBeGreaterThan(0) })
  it('pageCss mode', () => { expect(pageCss('A4','landscape')).toContain('297mm 210mm'); expect(pageCss('F4','portrait')).toContain('215mm 330mm'); expect(pageCss('F4','mixed')).toContain('landscape-page') })
  it('renderPrintHtml snapshot output nyata', () => { const html = renderPrintHtml(pkg); expect(html).toContain('<!DOCTYPE html>'); expect(html).toContain('@page'); expect(html).toContain('no-print'); expect(html).toContain('kop-school'); expect(html).toContain('Satu Juta Rupiah'); expect(html).toContain('Bukti Fisik'); expect(html).toContain('portrait-page'); expect(html).toMatchSnapshot() })
})
