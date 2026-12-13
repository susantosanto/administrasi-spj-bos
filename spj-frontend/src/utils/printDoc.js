// ASIK — cetak HTML dokumen lewat iframe tersembunyi (terpisah dari UI halaman).
// Memakai CSS cetak ASIK (docPageCss) supaya hasil sama dengan pratinjau layar.
import { docPageCss } from '../asik-core/docCss'

export function printDocHtml(html, title = 'Dokumen ASIK') {
  if (!html) return
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  try {
    const doc = frame.contentDocument
    doc.open()
    doc.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>` +
      `<style>${docPageCss()}</style></head><body>${html}</body></html>`,
    )
    doc.close()
    frame.contentWindow.focus()
    frame.contentWindow.print()
  } finally {
    setTimeout(() => frame.remove(), 2000)
  }
}

export default printDocHtml
