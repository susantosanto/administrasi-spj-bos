import { describe, it, expect } from 'vitest'
import { TRANSPOR_SHEETS, PAKET_TRANSPOR, TRANSPOR_KODE_REKENING, DEFAULT_TRANSPOR_CONFIG, transporTotal, buildTransporPaket, type TransporItem } from './index'

describe('PRIORITAS 5 Transpor & SPPD', () => {
  it('sheets + docs + kodeRekening + config', () => { expect(TRANSPOR_SHEETS).toEqual(['master','bukti','kwitansi','spt','sppd','visum']); expect(PAKET_TRANSPOR.length).toBe(5); expect(TRANSPOR_KODE_REKENING).toBe('5.1.02.04.01.0003'); expect(DEFAULT_TRANSPOR_CONFIG.tarifDefault).toBe(75000) })
  it('transporTotal + buildTransporPaket', () => {
    const tr = { id:'t', nomorSpt:'S', nomorSppd:'P', kodeRekening:'5.1.02.04.01.0003', participants:[{nama:'a',volume:1,tarif:75000},{nama:'b',volume:1,tarif:75000}] } as unknown as TransporItem
    expect(transporTotal(tr)).toBe(150000); const p = buildTransporPaket(tr, { tarifDefault: 50000 }); expect(p.totalNominal).toBe(150000); expect(p.config.tarifDefault).toBe(50000); expect(p.nomorSppd).toBe('P'); expect(p.participants.length).toBe(2)
  })
})
