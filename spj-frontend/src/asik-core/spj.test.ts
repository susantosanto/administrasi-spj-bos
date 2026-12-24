import { describe, it, expect } from 'vitest'
import { buildAutoSpjNarrative, getBosTahapFromIso, toRomanMonth, buildSpjPaketLengkap, calcTxTotals, PAKET_LENGKAP_DOCS, SPJ_SHEETS, SPJ_DOC_TYPES, type Transaction } from './index'

const tx = { id:'t', noBukti:'BNU1', bulanKey:'2026-08', tanggal:'2026-08-24', rekening:'5.1.02.01.01.0001', jenis:'Belanja Barang', uraian:'Beli bahan', sumberDana:'Bantuan Operasional Sekolah (BOS)', items:[{nama:'x',vol:1,satuan:'',harga:1000000}], taxes:[{nominal:20000}], noPesanan:'P', noBast:'BA', noShp:'SH', noKwitansi:'K' } as Transaction

describe('PRIORITAS 2 SPJ barang/jasa + paket cetak', () => {
  it('getBosTahapFromIso + toRomanMonth', () => { expect(getBosTahapFromIso('2026-08-24').kode).toBe('BOS-II'); expect(getBosTahapFromIso('2026-03-01').kode).toBe('BOS-I'); expect(toRomanMonth('2026-08-24')).toBe('VIII') })
  it('buildAutoSpjNarrative', () => { const n = buildAutoSpjNarrative(tx, {}); expect(n).toContain('penyedia dana'); expect(n).toContain('tahap II'); expect(n).toContain('sesuai nota terlampir'); expect(n).toContain('2026') })
  it('calcTxTotals + paket lengkap', () => {
    expect(calcTxTotals(tx)).toEqual({ bruto:1000000, pajak:20000, netto:980000 })
    const p = buildSpjPaketLengkap(tx, {}); expect(p.paket).toBe('paket_lengkap'); expect(p.docs).toEqual(['sp','bast','shp','gambar','nota','kwitansi']); expect(p.totals.netto).toBe(980000); expect(p.nomorSurat.noBast).toBe('BA')
  })
  it('PAKET_LENGKAP_DOCS + SPJ_SHEETS + SPJ_DOC_TYPES', () => { expect(PAKET_LENGKAP_DOCS.length).toBe(6); expect(SPJ_SHEETS).toContain('modela2'); expect(SPJ_DOC_TYPES).toContain('paket_lengkap') })
})
