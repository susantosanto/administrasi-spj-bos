// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { printDocHtml } from '../printDoc'

describe('printDocHtml lifecycle', () => {
  let iframePrint
  let iframeFocus
  let originalContentWindowDescriptor

  const installFrameWindowStubs = () => {
    const originalGetter = originalContentWindowDescriptor.get
    Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
      configurable: true,
      get() {
        const win = originalGetter.call(this)
        if (!win) return win
        Object.defineProperty(win, 'print', { configurable: true, value: iframePrint })
        Object.defineProperty(win, 'focus', { configurable: true, value: iframeFocus })
        return win
      },
    })
  }

  beforeEach(() => {
    iframePrint = vi.fn()
    iframeFocus = vi.fn()
    originalContentWindowDescriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow')
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', originalContentWindowDescriptor)
  })

  it('starts print once and removes its hidden iframe after afterprint', async () => {
    vi.useFakeTimers()
    installFrameWindowStubs()
    printDocHtml('<p>Dokumen</p>')
    const frame = document.querySelector('iframe')
    expect(frame).toBeTruthy()

    await vi.advanceTimersByTimeAsync(140)
    expect(iframePrint).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2000)
    expect(iframePrint).toHaveBeenCalledTimes(1)

    frame.contentWindow.dispatchEvent(new Event('afterprint'))
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('late image load after timeout cannot trigger a second print', async () => {
    vi.useFakeTimers()
    installFrameWindowStubs()
    const originalComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete')
    Object.defineProperty(HTMLImageElement.prototype, 'complete', { configurable: true, get: () => false })

    printDocHtml('<img src="pending.png" alt="" />')
    const image = document.querySelector('iframe').contentDocument.querySelector('img')
    await vi.advanceTimersByTimeAsync(1500)
    expect(iframePrint).toHaveBeenCalledTimes(1)

    image.dispatchEvent(new Event('load'))
    await vi.advanceTimersByTimeAsync(100)
    expect(iframePrint).toHaveBeenCalledTimes(1)

    document.querySelector('iframe').contentWindow.dispatchEvent(new Event('afterprint'))
    if (originalComplete) Object.defineProperty(HTMLImageElement.prototype, 'complete', originalComplete)
    else delete HTMLImageElement.prototype.complete
  })
})
