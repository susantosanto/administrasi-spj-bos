// ASIK — Fase 13c (slice): satu print engine HTML (pure; additive). Kop/terbilang/signers + kertas + snapshot-able.
// Catatan: belum menggabungkan render my-app template engine + spjjf print engine secara penuh; ini output HTML tunggal.
import { type DocumentPackage } from './document'
import { PAPER_DIMENSIONS } from './document'
import { esc } from './document'

const fmtRp = (n: number) => 'Rp ' + (Math.round(Number(n) || 0).toLocaleString('id-ID'))

export type PrintMode = 'portrait' | 'landscape' | 'mixed'

// CSS @page (mirror spjjf executePrintDirect; paper PAPER_DIMENSIONS)
export function pageCss(paperSize: string, mode: PrintMode = 'mixed'): string {
  const dim = PAPER_DIMENSIONS[paperSize as keyof typeof PAPER_DIMENSIONS] || PAPER_DIMENSIONS.F4
  if (mode === 'landscape') return `@page { size: ${dim.landscape}; margin: 0; } @page portrait-page { size: ${dim.landscape}; margin: 0; } @page landscape-page { size: ${dim.landscape}; margin: 0; }`
  if (mode === 'portrait') return `@page { size: ${dim.portrait}; margin: 0; } @page portrait-page { size: ${dim.portrait}; margin: 0; } @page landscape-page { size: ${dim.portrait}; margin: 0; }`
  return `@page { size: ${dim.portrait}; margin: 0; } @page portrait-page { size: ${dim.portrait}; margin: 0; } @page landscape-page { size: ${dim.landscape}; margin: 0; }`
}

// Render DocumentPackage → HTML dokumen cetak utuh (self-contained; pure)
export function renderPrintHtml(pkg: DocumentPackage, mode: PrintMode = 'mixed'): string {
  const s = pkg.signers || ({} as DocumentPackage['signers'])
  const items = Array.isArray(pkg.items) ? pkg.items : []
  const evidence = Array.isArray(pkg.evidence) ? pkg.evidence : []
  const orientationClass = pkg.orientation === 'landscape' ? 'landscape-page' : 'portrait-page'
  const itemsHtml = items.length ? `<table class="items"><thead><tr><th>Uraian</th><th>Vol</th><th>Satuan</th><th>Harga</th></tr></thead><tbody>${items.map((it: any) => `<tr><td>${esc(it?.nama)}</td><td style="text-align:center">${esc(it?.vol)}</td><td style="text-align:center">${esc(it?.satuan)}</td><td style="text-align:right">${fmtRp(it?.harga)}</td></tr>`).join('')}</tbody></table>` : ''
  const evHtml = evidence.length ? `<section class="bukti-fisik"><h2>Bukti Fisik</h2><ul>${evidence.map((e: any) => `<li>${esc(e.title)}${e.noBukti ? ' (' + esc(e.noBukti) + ')' : ''} — ${esc(e.status)}</li>`).join('')}</ul></section>` : ''
  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${esc(pkg.title)}</title>
<style>
${pageCss(pkg.paperSize, mode)}
body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:12mm;}
.no-print{display:none!important;}
.items{width:100%;border-collapse:collapse;margin-top:8px;}.items th,.items td{border:1px solid #000;padding:4px;}
.title{text-align:center;text-transform:uppercase;margin:8px 0;}.nomor{text-align:center;}
.signers{display:flex;justify-content:space-between;margin-top:24px;}.signers>div{text-align:center;}
.terbilang{font-style:italic;}.kop-l1{font-weight:bold;}.kop-school{font-weight:bold;text-transform:uppercase;}
@media print{ body{margin:0;} }
</style></head><body class="${orientationClass}">
${pkg.kopHtml || ''}
<h1 class="title">${esc(pkg.title)}</h1>
${pkg.nomorSurat ? `<p class="nomor">Nomor: ${esc(pkg.nomorSurat)}</p>` : ''}
${itemsHtml}
${pkg.terbilang ? `<p class="terbilang">Terbilang: ${esc(pkg.terbilang)}</p>` : ''}
${pkg.jumlah !== undefined ? `<p class="jumlah">Jumlah: <strong>${fmtRp(pkg.jumlah)}</strong></p>` : ''}
<div class="signers">
<div><div>${esc(s.menyetujui || 'Bendahara')}</div><div><strong>${esc(s.bendahara?.nama)}</strong></div><div>NIP. ${esc(s.bendahara?.nip)}</div></div>
<div><div>${esc(s.mengetahui || 'Kepala Sekolah')}</div><div><strong>${esc(s.kepsek?.nama)}</strong></div><div>NIP. ${esc(s.kepsek?.nip)}</div></div>
</div>
${evHtml}
${pkg.kelengkapan ? `<p class="kelengkapan">Kelengkapan: ${pkg.kelengkapan.ada}/${pkg.kelengkapan.total}</p>` : ''}
</body></html>`
}
