// ASIK — CSS cetak (docCss): body/pure/page rules + @page per kertas & orientasi (port print-engine).
import { describe, it, expect } from 'vitest'
import {
  PRINT_BODY_CSS, PRINT_PURE_CSS, PRINT_PAGE_RULES, docPageCss,
  PAPER_DIMENSIONS, buildPageRules, printDocumentCss,
} from './docCss'

describe('docCss — CSS dokumen cetak ASIK (port spjjf print-engine)', () => {
  it('docPageCss memuat body + kelas dokumen + aturan page-break', () => {
    const css = docPageCss()
    expect(css).toContain(PRINT_BODY_CSS.trim())
    expect(css).toContain('.doc-page {')
    expect(css).toContain('.terbilang-box')
    expect(css).toContain('.page-break')
    expect(PRINT_PURE_CSS).toContain('.kop-wrap')
    expect(PRINT_PAGE_RULES).toContain('.no-print')
  })

  it('kelas orientasi memakai named page (dicocokkan buildPageRules)', () => {
    expect(PRINT_PURE_CSS).toContain('page: landscape-page')
    expect(PRINT_PURE_CSS).toContain('page: portrait-page')
  })

  it('PAPER_DIMENSIONS: 4 kertas seperti spjjf', () => {
    expect(Object.keys(PAPER_DIMENSIONS)).toEqual(['F4', 'A4', 'Legal', 'Letter'])
    expect(PAPER_DIMENSIONS.F4.portrait).toBe('215mm 330mm')
    expect(PAPER_DIMENSIONS.F4.landscape).toBe('330mm 215mm')
    expect(PAPER_DIMENSIONS.A4.landscape).toBe('297mm 210mm')
  })

  it('buildPageRules mixed (default): @page portrait + landscape-page terpisah', () => {
    const r = buildPageRules('F4')
    expect(r).toContain('@page { size: 215mm 330mm; margin: 0; }')
    expect(r).toContain('@page portrait-page { size: 215mm 330mm;')
    expect(r).toContain('@page landscape-page { size: 330mm 215mm;')
  })

  it('buildPageRules portrait/landscape memaksa kedua named page ke satu ukuran', () => {
    const p = buildPageRules('A4', 'portrait')
    expect(p).toContain('@page landscape-page { size: 210mm 297mm;')
    const l = buildPageRules('A4', 'landscape')
    expect(l).toContain('@page portrait-page { size: 297mm 210mm;')
  })

  it('buildPageRules kertas tak dikenal → fallback F4; kertas dari state', () => {
    expect(buildPageRules('A5')).toBe(buildPageRules(undefined))
    expect(buildPageRules('Legal')).toContain('legal landscape')
    expect(buildPageRules('Letter', 'mixed')).toContain('letter portrait')
  })

  it('printDocumentCss = body + dokumen + no-print + @page + media print', () => {
    const css = printDocumentCss('A4')
    expect(css).toContain('Times New Roman')
    expect(css).toContain('.doc-page')
    expect(css).toContain('.no-print { display: none !important; }')
    expect(css).toContain('@page { size: 210mm 297mm;')
    expect(css).toContain('-webkit-print-color-adjust: exact')
  })
})
