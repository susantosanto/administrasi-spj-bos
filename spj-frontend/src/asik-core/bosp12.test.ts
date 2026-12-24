import { describe, it, expect } from 'vitest'
import { BOSP_12_KOMPONEN_MASTER, sanitizeRkas12, createEmptyFiscalWorkspace } from './index'

describe('PRIORITAS 6 12 Komponen BOSP', () => {
  it('master 12 + defaults', () => { expect(BOSP_12_KOMPONEN_MASTER.length).toBe(12); expect(BOSP_12_KOMPONEN_MASTER[0].kode).toBe('01'); expect(BOSP_12_KOMPONEN_MASTER[11].uraian).toBe('Pembayaran honor'); expect(BOSP_12_KOMPONEN_MASTER[0].defaultOp).toBe(4468600) })
  it('sanitizeRkas12 merge master + custom', () => {
    const r = sanitizeRkas12({ tahun:'2026', items:[{ kode:'1', operasi:999, rincian:'custom' }] })
    expect(r.items.length).toBe(12); expect(r.items[0].kode).toBe('01'); expect(r.items[0].operasi).toBe(999); expect(r.items[0].rincian).toBe('custom'); expect(r.items[0].uraian).toBe('Penerimaan Peserta Didik baru'); expect(r.items[1].operasi).toBe(0)
  })
  it('createEmptyFiscalWorkspace rkas12 master', () => { const w = createEmptyFiscalWorkspace('2027'); expect(w.rkas12.items.length).toBe(12); expect(w.rkas12.items[0].operasi).toBe(4468600) })
})
