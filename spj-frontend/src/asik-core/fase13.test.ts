import { describe, it, expect } from 'vitest'
import {
  smartClassifyArkas2027, matchCustomArkasRule, getJenisForKategori, getDefaultCustomArkasRules, learnCustomArkasRule,
  autoSyncPajakFromBku, detectTaxTypeFromUraian, detectTaxRateFromUraian, extractBkuTaxSourceRows, sanitizePajakConfig, sanitizePajakItem, defaultPajakConfig,
  sanitizeState, type BkuDraft, type BkuLedgerRow, type PajakItem,
} from './index'

describe('Fase 13a klasifikasi ARKAS + aturan kustom', () => {
  it('4 lapis smartClassifyArkas2027', () => {
    expect(smartClassifyArkas2027('5.1.02.02.01.0013', 'honor guru', '').kategori).toBe('honor')
    expect(smartClassifyArkas2027('5.1.02.02.01.0029', 'x', '').kategori).toBe('ekskul')
    expect(smartClassifyArkas2027('5.1.02.01.01.0053', 'snack', '').kategori).toBe('konsumsi')
    expect(smartClassifyArkas2027('5.1.02.01.01.0001', 'beli bahan', '').jenis).toBe('Belanja Barang')
    expect(smartClassifyArkas2027('5.2.01.01.01.0001', 'mebel', '').jenis).toBe('Belanja Modal')
    // Lapis 3 program signal
    expect(smartClassifyArkas2027('5.1.02.02.01.0099', 'honor', '07.12.02.').kategori).toBe('honor')
    // Lapis 4 fallback + known code
    expect(smartClassifyArkas2027('5.1.02.01.01.9999', 'x', '').confidence).toBe('review')
    expect(smartClassifyArkas2027('5.1.02.01.01.0001', 'x', '', { isKnownCode: () => true }).source).toBe('dict_fallback')
  })
  it('matchCustomArkasRule wildcard + keyword + program', () => {
    const rules = [{ rekening: '5.1.02.01.*', keyword: 'atk', kategori: 'spj' }]
    expect(matchCustomArkasRule('5.1.02.01.01.0024', 'beli atk', '', rules)?.kategori).toBe('spj')
    expect(matchCustomArkasRule('5.1.02.02.01.0013', 'beli atk', '', rules)).toBeNull()
  })
  it('getJenisForKategori', () => {
    expect(getJenisForKategori('ekskul')).toBe('Honor Pembina Ekskul'); expect(getJenisForKategori('transpor')).toBe('Perjalanan Dinas')
    expect(getJenisForKategori('tukang', '5.1.02.03.01.0001')).toBe('Belanja Pemeliharaan'); expect(getJenisForKategori('spj', '5.2.x')).toBe('Belanja Modal')
  })
  it('getDefaultCustomArkasRules + learnCustomArkasRule', () => {
    expect(getDefaultCustomArkasRules()[0].rekening).toBe('5.1.02.02.01.0029')
    const out = learnCustomArkasRule(getDefaultCustomArkasRules(), '5.1.02.01.01.0024', 'Beli ATK', '', 'spj')
    expect(out.rules.some(r => r.rekening === '5.1.02.01.01.0024')).toBe(true)
  })
})

describe('Fase 13a pajakItems + autoSyncPajakFromBku', () => {
  it('detectTaxType + rate', () => {
    expect(detectTaxTypeFromUraian('Setor PPN 11%')).toBe('ppn'); expect(detectTaxTypeFromUraian('PPh Pasal 21')).toBe('pph21'); expect(detectTaxTypeFromUraian('PPh 22')).toBe('pph22'); expect(detectTaxTypeFromUraian('Setor PPh 23')).toBe('pph23')
    expect(detectTaxRateFromUraian('x', 'ppn')).toBe(0.11); expect(detectTaxRateFromUraian('PPh 23 2%', 'pph23')).toBe(0.02); expect(detectTaxRateFromUraian('Setor PPN 11%', 'ppn')).toBe(0.11)
  })
  it('extractBkuTaxSourceRows (setor vs terima, bunga diabaikan)', () => {
    const rows: BkuLedgerRow[] = [
      { id:'a', no:1, tanggal:'2026-08-01', bulanKey:'2026-08', program:'', rekening:'', noBukti:'', uraian:'Setor PPh 23', penerimaan:0, pengeluaran:2000, saldo:0, rowType:'pajak' },
      { id:'b', no:2, tanggal:'2026-08-01', bulanKey:'2026-08', program:'', rekening:'', noBukti:'', uraian:'Pajak Bunga', penerimaan:0, pengeluaran:5, saldo:0, rowType:'pajak' },
    ]
    expect(extractBkuTaxSourceRows(rows).length).toBe(1)
  })
  it('autoSyncPajakFromBku per_item + matching + preserve manual + NTPN', () => {
    const drafts: BkuDraft[] = [{ id:'d1', tanggal:'2026-08-24', bulanKey:'2026-08', program:'', rekening:'', noBukti:'BNU1', uraian:'Beli barang', kategori:'spj', jenis:'Belanja Barang', jumlah:1000000 }]
    const ledger: BkuLedgerRow[] = [{ id:'t', no:1, tanggal:'2026-08-24', bulanKey:'2026-08', program:'', rekening:'', noBukti:'BNU1', uraian:'Setor PPh 23 2%', penerimaan:0, pengeluaran:20000, saldo:0, rowType:'pajak' }]
    const manual: PajakItem = { id:'m', bulanKey:'2026-08', jenisPajak:'pph23', nominalPajak:999, isManual:true }
    const out = autoSyncPajakFromBku(drafts, ledger, [manual], { modeRincian:'per_item' })
    const auto = out.find(x => !x.isManual)!
    expect(auto.nominalPajak).toBe(20000); expect(auto.jenisPajak).toBe('pph23'); expect(auto.nilaiBelanja).toBe(1000000); expect(auto.noBukti).toBe('BNU1')
    expect(out.some(x => x.id === 'm')).toBe(true)
    // preserve userMeta
    const again = autoSyncPajakFromBku(drafts, ledger, [{ ...auto, ntpn:'12345', tanggalBayar:'2026-09-01' }], {})
    expect(again.find(x => !x.isManual)?.ntpn).toBe('12345')
  })
  it('sanitizePajakConfig + sanitizePajakItem + sanitizeState pajakItems', () => {
    expect(defaultPajakConfig().modeRincian).toBe('per_item')
    expect(sanitizePajakConfig({ tampilBulanKosong: false }).tampilBulanKosong).toBe(false)
    expect(sanitizePajakItem({ id:'x', jenisPajak:'zzz', nominalPajak:'100' })?.jenisPajak).toBe('pph23'); expect(sanitizePajakItem({ id:'x', nominalPajak:'100' })?.nominalPajak).toBe(100)
    const s = sanitizeState({ pajakItems: [{ id:'p', jenisPajak:'ppn', nominalPajak: 11, isManual: true }] })
    expect((s.pajakItems[0] as any).jenisPajak).toBe('ppn'); expect((s.pajakItems[0] as any).isManual).toBe(true)
  })
})
