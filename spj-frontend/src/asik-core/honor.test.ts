import { describe, it, expect } from 'vitest'
import { HONOR_MODES, HONOR_SHEETS, PAKET_HONOR_DOCS, HONOR_KODE_REKENING, calcHonorRecipient, buildHonorPaket, type HonorPeriod } from './index'

describe('PRIORITAS 4 Honor/Tukang/Ekskul/Kuota', () => {
  it('modes/sheets/docs + kodeRekening', () => {
    expect(HONOR_MODES).toEqual(['guru','tukang','ekskul','kuota']); expect(HONOR_SHEETS).toContain('jadwal'); expect(PAKET_HONOR_DOCS).toContain('kwitansi')
    expect(HONOR_KODE_REKENING.ekskul).toBe('5.1.02.02.01.0029'); expect(HONOR_KODE_REKENING.kuota).toBe('5.1.02.02.01.0063')
  })
  it('calcHonorRecipient + buildHonorPaket', () => {
    expect(calcHonorRecipient({ id:'r', volume:1, tarif:100000, pphPersen:5 })).toEqual({ bruto:100000, pajak:5000, netto:95000 })
    const per = { id:'p', nomorBnu:'BNU1', kodeRekening:'5.1.02.02.01.0013', uraian:'Honor', recipients:[{ id:'r', aktif:true, volume:1, tarif:100000, pphPersen:5 },{ id:'x', aktif:false, volume:1, tarif:9, pphPersen:0 }] } as unknown as HonorPeriod
    const pk = buildHonorPaket(per, 'guru')
    expect(pk.totals.bruto).toBe(100000); expect(pk.totals.pajak).toBe(5000); expect(pk.recipients.length).toBe(1); expect(pk.nomorBnu).toBe('BNU1')
  })
})
