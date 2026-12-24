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

  let fallbackTimer = null
  let settleTimer = null
  let cleanupTimer = null
  let cleanup = () => frame.remove()
  const clearLifecycleTimers = () => {
    if (fallbackTimer) clearTimeout(fallbackTimer)
    if (settleTimer) clearTimeout(settleTimer)
    if (cleanupTimer) clearTimeout(cleanupTimer)
    fallbackTimer = null
    settleTimer = null
    cleanupTimer = null
  }

  try {
    const doc = frame.contentDocument
    doc.open()
    doc.write(
      `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${judul}</title>` +
      `<style>${css}</style></head><body>${html}</body></html>`,
    )
    doc.close()

    let printStarted = false
    cleanup = () => {
      clearLifecycleTimers()
      frame.contentWindow.removeEventListener('afterprint', cleanup)
      frame.remove()
    }
    const run = () => {
      if (printStarted || !frame.isConnected) return
      printStarted = true
      if (fallbackTimer) clearTimeout(fallbackTimer)
      frame.contentWindow.focus()
      frame.contentWindow.print()
      cleanupTimer = setTimeout(cleanup, 60_000)
    }
    frame.contentWindow.addEventListener('afterprint', cleanup, { once: true })

    // Tunggu semua gambar (mirip spjjf: load/error + fallback timer).
    const imgs = Array.from(doc.images || [])
    const pending = imgs.filter((img) => !img.complete)
    if (pending.length === 0) {
      settleTimer = setTimeout(run, 140)
    } else {
      let done = 0
      fallbackTimer = setTimeout(run, 1500)
      const onImg = () => {
        done++
        if (done >= pending.length) {
          if (fallbackTimer) clearTimeout(fallbackTimer)
          settleTimer = setTimeout(run, 80)
        }
      }
      pending.forEach((im) => {
        im.addEventListener('load', onImg, { once: true })
        im.addEventListener('error', onImg, { once: true })
      })
    }
  } catch (e) {
    // Fallback popup (spjjf memakai toast; di sini kembalikan error ke caller).
    clearLifecycleTimers()
    frame.contentWindow?.removeEventListener('afterprint', cleanup)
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
