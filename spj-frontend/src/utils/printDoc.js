// ASIK — cetak HTML dokumen lewat iframe tersembunyi (terpisah dari UI halaman).
// Port pola spjjf `executePrintDirect`: CSS @page per kertas/orientasi + MENUNGGU semua
// gambar (foto data-URL) selesai dimuat sebelum memanggil print() supaya tidak blank.
import { printDocumentCss } from '../asik-core/docCss'

/**
 * @param html  HTML dokumen (builder asik-core)
 * @param judul judul tab dokumen cetak
 * @param opts  paperSize ('F4'|'A4'|'Legal'|'Letter') & mode ('portrait'|'landscape'|'mixed')
 */
export function printDocHtml(html, judul = 'Dokumen ASIK', opts = {}) {
  if (!html) return
  const paperSize = opts.paperSize || 'F4'
  const mode = opts.mode || 'mixed'
  const css = printDocumentCss(paperSize, mode)

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)

  try {
    const doc = frame.contentDocument
    doc.open()
    doc.write(
      `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${judul}</title>` +
      `<style>${css}</style></head><body>${html}</body></html>`,
    )
    doc.close()

    const run = () => {
      frame.contentWindow.focus()
      frame.contentWindow.print()
    }

    // Tunggu semua gambar (mirip spjjf: load/error + fallback timer).
    const imgs = Array.from(doc.images || [])
    const pending = imgs.filter((img) => !img.complete)
    if (pending.length === 0) {
      setTimeout(run, 140)
    } else {
      let done = 0
      const timer = setTimeout(run, 1500)
      const onImg = () => {
        done++
        if (done >= pending.length) {
          clearTimeout(timer)
          setTimeout(run, 80)
        }
      }
      pending.forEach((im) => {
        im.addEventListener('load', onImg)
        im.addEventListener('error', onImg)
      })
    }
  } catch (e) {
    // Fallback popup (spjjf memakai toast; di sini kembalikan error ke caller).
    const win = window.open('', '_blank')
    if (!win) {
      console.error('Popup cetak diblokir browser.', e)
      frame.remove()
      return
    }
    win.document.open()
    win.document.write(
      `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${judul}</title>` +
      `<style>${css}</style></head><body>${html}</body></html>`,
    )
    win.document.close()
    win.onload = () => {
      win.focus()
      win.print()
    }
    frame.remove()
  }
}

export default printDocHtml
