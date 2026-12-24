import { describe, it, expect } from 'vitest'
import {
  inferSmartKonsumsiFromNominal, getContextualGuestRole,
  createEmptyFiscalWorkspace, saveCurrentToFiscalWorkspace, switchFiscalYearWorkspace,
  syncPajakRekapToTransactions, syncHonorTaxesToPajakRekap, syncSpjTxTaxesToPajakRekap, mapPajakCodeToSpjLabel, mapSpjLabelToPajakCode, calcTxTotals, getActiveHonorTotals, calcHonorRecipient,
  ARKAS_REKENING_DICT, getArkasRekeningName, getArkasActivityInfo, smartClassifyArkas2027, getDefaultState, type PajakItem,
} from './index'

describe('Fase 1a meetings inferSmartKonsumsiFromNominal', () => {
  it('snack vs makan + harga + porsi', () => {
    const r = inferSmartKonsumsiFromNominal(540000, 'konsumsi rapat', '', 6)
    expect(r.hargaSatuan).toBe(30000); expect(r.totalPorsi).toBe(18); expect(r.jumlahPeserta + 0).toBeGreaterThan(0)
    expect(inferSmartKonsumsiFromNominal(60000, 'snack rapat', '', 6).isSnack).toBe(true)
  })
  it('getContextualGuestRole', () => {
    expect(getContextualGuestRole('jamuan tamu', '', '').mode).toBe('tamu_only')
    expect(getContextualGuestRole('pemeliharaan tukang', '', '').mode).toBe('tukang')
    expect(getContextualGuestRole('pramuka', '', '').mode).toBe('guru_plus_tamu')
  })
})

describe('Fase 1a fiscalWorkspaces', () => {
  it('createEmptyFiscalWorkspace 2027', () => {
    const w = createEmptyFiscalWorkspace('2027'); expect(w.year).toBe('2027'); expect(w.title).toContain('2027'); expect(w.statusBadge).toBe('Draf'); expect(w.drafts).toEqual([]); expect(w.rkas12.tahun).toBe('2027')
  })
  it('saveCurrent + switch (pure, non-destructive)', () => {
    const st = getDefaultState(); st.school = { ...st.school, tahun: '2026' }; st.drafts = [{ id:'d', tanggal:'2026-08-01', bulanKey:'2026-08', program:'', rekening:'', noBukti:'BNU1', uraian:'x', kategori:'spj', jenis:'Belanja Barang', jumlah:100 }]
    const saved = saveCurrentToFiscalWorkspace(st); expect((saved.fiscalWorkspaces['2026'] as any).drafts.length).toBe(1); expect(st.drafts.length).toBe(1) // input tidak diubah
    const sw = switchFiscalYearWorkspace(saved, '2027'); expect(sw.ok).toBe(true); expect((sw.state.school as any).tahun).toBe('2027'); expect(sw.state.drafts).toEqual([]); expect(sw.state.fiscalWorkspaces['2026']).toBeTruthy(); expect(sw.state.fiscalWorkspaces['2027']).toBeTruthy(); expect(sw.state.activeTxIndex).toBe(0)
    expect(switchFiscalYearWorkspace(st, 'xx').ok).toBe(false)
  })
})

describe('Fase 1a pajak sync', () => {
  it('mapPajak + calcTx + honor', () => {
    expect(mapPajakCodeToSpjLabel('pph21')).toBe('PPh 21 (5%)'); expect(mapSpjLabelToPajakCode('PPh 23 (2%)')).toBe('pph23'); expect(mapSpjLabelToPajakCode('PPN 11%')).toBe('ppn')
    expect(calcTxTotals({ id:'t', items:[{nama:'x',vol:1,satuan:'',harga:100}], taxes:[{nominal:5}] } as any)).toEqual({ bruto:100, pajak:5, netto:95 })
    expect(calcHonorRecipient({ id:'r', volume:1, tarif:100, pphPersen:5 })).toEqual({ bruto:100, pajak:5, netto:95 })
    expect(getActiveHonorTotals([{ id:'r', aktif:true, volume:1, tarif:100, pphPersen:5 }], []).pajak).toBe(5)
  })
  it('syncPajakRekapToTransactions', () => {
    const pajak: PajakItem[] = [{ id:'p', bulanKey:'2026-08', noBukti:'BNU1', jenisPajak:'pph23', nominalPajak:2000, ntpn:'N1', kodeBilling:'B1', tanggalBayar:'2026-09-01' }]
    const tx = [{ id:'t', noBukti:'BNU1', bulanKey:'2026-08', tanggal:'2026-08-24', items:[{nama:'x',vol:1,satuan:'',harga:100000}], taxes:[] }] as any
    const r = syncPajakRekapToTransactions(tx, pajak); const taxes = r.transactions[0].taxes as any[]
    expect(r.updatedCount).toBe(1); expect(taxes[0].syncedFromPajak).toBe(true); expect(taxes[0].nominal).toBe(2000); expect(taxes[0].ntpn).toBe('N1'); expect(taxes[0].jenis).toBe('PPh 23 (2%)')
  })
  it('syncHonorTaxesToPajakRekap PPh21', () => {
    const out = syncHonorTaxesToPajakRekap([], [{ id:'h', nomorBnu:'BNU9', bulanKey:'2026-08', recipients:[{ id:'r', aktif:true, volume:1, tarif:100000, pphPersen:5 }] } as any], [], [])
    const p = out.find(x => x.jenisPajak === 'pph21'); expect(p?.nominalPajak).toBe(5000); expect((p as any).sourceHonorId).toBe('h')
  })
  it('syncSpjTxTaxesToPajakRekap', () => {
    const tx = { id:'t', noBukti:'BNU2', bulanKey:'2026-08', tanggal:'2026-08-01', uraian:'x', items:[{nama:'x',vol:1,satuan:'',harga:100000}], taxes:[{ jenis:'PPh 23 (2%)', nominal:2000, ntpn:'N' }] } as any
    const r = syncSpjTxTaxesToPajakRekap(tx, []); expect(r.pajakItems.some(p => (p as any).sourceSpjTxId === 't' && p.nominalPajak === 2000)).toBe(true)
  })
})

describe('Fase 1a ARKAS_REKENING_DICT 280 + aktivitas', () => {
  it('280 keys + lookup', () => { expect(Object.keys(ARKAS_REKENING_DICT).length).toBe(280); expect(getArkasRekeningName('5.1.02.01.01.0001')).toBe('Belanja Bahan-Bahan Bangunan dan Konstruksi') })
  it('getArkasActivityInfo', () => { const a = getArkasActivityInfo('03.03.06.', '5.1.02.01.01.0001'); expect(a.rekeningNama).toContain('Bahan-Bahan Bangunan'); expect(a.kegiatan).toBe('03.03.06.') })
  it('smartClassify known code default', () => { expect(smartClassifyArkas2027('5.1.02.01.01.0001', 'x', '').source).toBe('dict_fallback'); expect(smartClassifyArkas2027('5.9.99.99.99.9999', 'x', '').confidence).toBe('review') })
})

describe('normalizeSpjSchool my-app identitas sekolah → asik-core', () => {
  it('namaSekolah→sekolah, kabupaten→kota, tahunAnggaran→tahun, pejabat ks/bendahara, logo', async () => {
    const { normalizeSpjSchool, migrateSpjMultiKey } = await import('./index')
    const my = { namaSekolah: 'SDN LEBAKLEUNGSIR', npsn: '20228636', kabupaten: 'Bandung Barat', tahunAnggaran: '2025/2026', pejabat: { ks: { nama: 'BADRUDDIN, S.Ag.', nip: '197405082014121002' }, bendahara: { nama: 'DEDE GUNAWAN, S.Pd', nip: '198507172020121003' } }, logo_sekolah: 'data:img' }
    const s = normalizeSpjSchool(my)
    expect(s.sekolah).toBe('SDN LEBAKLEUNGSIR'); expect(s.npsn).toBe('20228636'); expect(s.kota).toBe('Bandung Barat'); expect(String(s.tahun)).toContain('2025')
    expect(s.kepsekNama).toBe('BADRUDDIN, S.Ag.'); expect(s.bendaharaNama).toBe('DEDE GUNAWAN, S.Pd'); expect(s.bendaharaNip).toBe('198507172020121003'); expect(s.logoKiri).toBe('data:img')
    // via migrateSpjMultiKey
    const store: Record<string, unknown> = { spj_data_sekolah: my }
    const m = migrateSpjMultiKey((k) => store[k], ['spj_data_sekolah'])
    expect((m.school as any).sekolah).toBe('SDN LEBAKLEUNGSIR'); expect((m.school as any).kepsekNama).toBe('BADRUDDIN, S.Ag.')
  })
})
