// ASIK — CSS dokumen cetak (port spjjf `js/print/print-engine.js` `PRINT_BODY_CSS` + `PRINT_PURE_CSS`,
// plus aturan `print-page-break` dari `spjjf/css/app.css`). Murni string; tanpa DOM.

/** Body cetak (spjjf `PRINT_BODY_CSS`). */
export const PRINT_BODY_CSS = `
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; background: #fff; color: #000; font-family: 'Times New Roman', Times, serif; font-size: 10pt; line-height: 1.35; }
`

/** Kelas `.doc-page` (kop, tabel, tanda tangan, foto) — spjjf `PRINT_PURE_CSS`. */
export const PRINT_PURE_CSS = `
    .doc-page, .doc-page * { box-sizing: border-box; }
    .doc-page { width: 100%; padding: 11mm 13mm; page-break-after: always; break-after: page; background: #fff; color: #000; font-family: 'Times New Roman', Times, serif; font-size: 10pt; line-height: 1.35; }
    .doc-page.is-landscape { page: landscape-page; padding: 9mm 12mm; }
    .doc-page.is-portrait { page: portrait-page; padding: 12mm 14mm; }
    .doc-page:last-child { page-break-after: auto; break-after: auto; }
    .doc-page .kop-wrap { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px double #000; padding-bottom: 6px; margin-bottom: 10px; gap: 10px; }
    .doc-page .kop-wrap.kons-kop { border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 8px; }
    .doc-page .kop-logo { width: 58px; height: 58px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
    .doc-page .kop-logo img { max-width: 58px; max-height: 58px; object-fit: contain; }
    .doc-page .kop-text { flex: 1; text-align: center; line-height: 1.24; }
    .doc-page .kop-l1 { font-size: 11pt; font-weight: bold; text-transform: uppercase; }
    .doc-page .kop-l2 { font-size: 11.5pt; font-weight: bold; text-transform: uppercase; }
    .doc-page .kop-school { font-size: 13.5pt; font-weight: bold; text-transform: uppercase; margin-top: 1px; }
    .doc-page .kop-addr { font-size: 8pt; font-style: italic; margin-top: 2px; }
    .doc-page .doc-title { text-align: center; font-weight: bold; text-transform: uppercase; font-size: 11.5pt; text-decoration: underline; margin-top: 4px; }
    .doc-page .doc-subtitle { text-align: center; font-size: 9.5pt; margin-bottom: 10px; }
    .doc-page table.tbl { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 9pt; }
    .doc-page table.tbl.fixed-tbl { table-layout: fixed; }
    .doc-page table.tbl.fixed-tbl th, .doc-page table.tbl.fixed-tbl td { overflow-wrap: break-word; word-wrap: break-word; }
    .doc-page table.tbl th, .doc-page table.tbl td { border: 1px solid #000; padding: 4px 5px; vertical-align: middle; }
    .doc-page table.tbl th { background: #f8fafc; font-weight: bold; text-align: center; }
    .doc-page table.tbl tr { break-inside: avoid; page-break-inside: avoid; }
    .doc-page table.plain { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    .doc-page table.plain td { padding: 2px 3px; vertical-align: top; }
    .doc-page .text-center { text-align: center; }
    .doc-page .text-right { text-align: right; }
    .doc-page .text-left { text-align: left; }
    .doc-page .bold { font-weight: bold; }
    .doc-page .italic { font-style: italic; }
    .doc-page .underline { text-decoration: underline; }
    .doc-page .terbilang-box { background: #f8fafc; border: 1px solid #000; padding: 5px 8px; font-style: italic; font-weight: bold; }
    .doc-page .sig-grid-3 { display: flex; justify-content: space-between; text-align: center; margin-top: 16px; page-break-inside: avoid; break-inside: avoid; font-size: 9pt; }
    .doc-page .sig-grid-3 > div { width: 32%; }
    .doc-page .sig-grid-2 { display: flex; justify-content: space-between; text-align: center; margin-top: 14px; page-break-inside: avoid; break-inside: avoid; font-size: 9.5pt; }
    .doc-page .sig-grid-2 > div { width: 46%; }
    .doc-page .sig-right { display: flex; justify-content: flex-end; margin-top: 14px; page-break-inside: avoid; break-inside: avoid; font-size: 9.5pt; }
    .doc-page .sig-right > div { width: 240px; text-align: left; }
    .doc-page .sig-space { height: 48px; }
    .doc-page .box-a2 { border: 2px solid #000; padding: 10px; }
    .doc-page .a2-cols { display: flex; gap: 14px; }
    .doc-page .a2-left { width: 50%; border-right: 1px solid #000; padding-right: 12px; }
    .doc-page .a2-right { width: 50%; }
    .doc-page .flex-between { display: flex; justify-content: space-between; align-items: flex-start; }
    .doc-page .ttd-l { border-right: 1px dotted #64748b !important; vertical-align: top !important; text-align: left; padding: 2px 5px !important; font-size: 8.5pt; }
    .doc-page .ttd-r { border-left: 1px dotted #64748b !important; vertical-align: top !important; text-align: left; padding: 2px 5px !important; font-size: 8.5pt; }
    .doc-page .resume-box { border: 1px solid #000; padding: 12px; white-space: pre-line; text-align: justify; line-height: 1.5; }
    .doc-page .doc-photo-grid-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; width: 100%; margin-bottom: 10px; }
    .doc-page .doc-photo-stack { display: flex; flex-direction: column; gap: 9px; width: 76%; max-width: 460px; margin: 0 auto 10px auto; }
    .doc-page .doc-photo-card { border: 1px solid #000; background: #fff; display: flex; flex-direction: column; min-width: 0; page-break-inside: avoid; break-inside: avoid; }
    .doc-page .doc-photo-slot { width: 100%; padding: 6px 8px; background: #ffffff; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .doc-page .doc-photo-slot img.fit-contain { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; display: block; margin: 0 auto; }
    .doc-page .doc-photo-slot img.fit-cover { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 2px; }
`

/** Aturan tambahan spjjf `css/app.css` (dipakai builder multi-halaman + pemisah halaman). */
export const PRINT_PAGE_RULES = `
    .no-print { display: none !important; }
    .print-page-break { page-break-after: always; break-after: page; }
    .print-page-break:last-child { page-break-after: auto; break-after: auto; }
    .page-break { page-break-after: always; break-after: page; }
    .page-break:last-child { page-break-after: auto; break-after: auto; }
    @media print {
        html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
`

/** Gabungan CSS siap sisip ke `<style>` halaman pratinjau/cetak. */
export function docPageCss(): string {
  return `${PRINT_BODY_CSS}\n${PRINT_PURE_CSS}\n${PRINT_PAGE_RULES}`
}

/** spjjf `PAPER_DIMENSIONS` (constants.js) — ukuran kertas per orientasi. */
export const PAPER_DIMENSIONS: Record<string, { portrait: string; landscape: string; label: string }> = {
  F4: { portrait: '215mm 330mm', landscape: '330mm 215mm', label: 'F4 / Folio' },
  A4: { portrait: '210mm 297mm', landscape: '297mm 210mm', label: 'A4' },
  Legal: { portrait: 'legal portrait', landscape: 'legal landscape', label: 'Legal' },
  Letter: { portrait: 'letter portrait', landscape: 'letter landscape', label: 'Letter' },
}

export type PrintMode = 'portrait' | 'landscape' | 'mixed'

/**
 * spjjf `executePrintDirect` pageRules — aturan `@page` per kertas + orientasi.
 * `mixed` = default spjjf: portrait-page & landscape-page didefinisikan terpisah
 * sehingga paket dokumen campur orientasi (mis. paket SPJ) tercetak benar.
 */
export function buildPageRules(paperSize?: string, mode: PrintMode = 'mixed'): string {
  const dim = PAPER_DIMENSIONS[String(paperSize || 'F4')] || PAPER_DIMENSIONS.F4
  if (mode === 'landscape') {
    return `@page { size: ${dim.landscape}; margin: 0; } @page portrait-page { size: ${dim.landscape}; margin: 0; } @page landscape-page { size: ${dim.landscape}; margin: 0; }`
  }
  if (mode === 'portrait') {
    return `@page { size: ${dim.portrait}; margin: 0; } @page portrait-page { size: ${dim.portrait}; margin: 0; } @page landscape-page { size: ${dim.portrait}; margin: 0; }`
  }
  return `@page { size: ${dim.portrait}; margin: 0; } @page portrait-page { size: ${dim.portrait}; margin: 0; } @page landscape-page { size: ${dim.landscape}; margin: 0; }`
}

/** CSS lengkap dokumen cetak (body + kelas dokumen + aturan @page) untuk iframe/print window. */
export function printDocumentCss(paperSize?: string, mode: PrintMode = 'mixed'): string {
  return `${PRINT_BODY_CSS}\n${PRINT_PURE_CSS}\n.no-print { display: none !important; }\n${buildPageRules(paperSize, mode)}\n@media print {\n    html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }\n}`
}
