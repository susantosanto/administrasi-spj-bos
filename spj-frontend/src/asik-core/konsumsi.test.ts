import { describe, it, expect } from 'vitest'
import { KONSUMSI_SHEETS, PAKET_KONSUMSI_DOCS, buildKonsumsiPaket, inferSmartKonsumsiFromNominal, type Meeting } from './index'

describe('PRIORITAS 3 Konsumsi/Rapat', () => {
  it('sheets + paket + printMode', () => { expect(KONSUMSI_SHEETS).toEqual(['master','hadir','konsumsi','resume','foto']); expect(PAKET_KONSUMSI_DOCS).toEqual(['penerima','hadir','resume','dokumentasi']) })
  it('buildKonsumsiPaket + inferSmart', () => {
    const m = { id:'m', nominal:540000, agenda:'konsumsi rapat', kodeKegiatan:'', program:'', notulisId:'e1', pairGroupId:'p', cetakResume:true, resume:'R' } as unknown as Meeting
    const p = buildKonsumsiPaket(m, 6, 'gabung')
    expect(p.printMode).toBe('gabung'); expect(p.nominal).toBe(540000); expect(p.smart.hargaSatuan).toBe(30000); expect(p.cetakResume).toBe(true); expect(p.notulisId).toBe('e1')
    expect(inferSmartKonsumsiFromNominal(540000, 'x', '', 6).totalPorsi).toBe(18)
  })
})
