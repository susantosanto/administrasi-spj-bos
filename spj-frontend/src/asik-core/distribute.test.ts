import { describe, it, expect } from 'vitest'
import { BKU_DISTRIBUTORS, BKU_DISTRIBUTOR_KEYS, autoGroupDraftsToSpj, autoDistributeAllDrafts, type BkuDraft } from './index'

const d = (over: Partial<BkuDraft>): BkuDraft => ({ id:'x', tanggal:'2026-08-24', bulanKey:'2026-08', program:'03.03.06.', rekening:'5.1.02.01.01.0001', noBukti:'BNU1', uraian:'x', kategori:'spj', jenis:'Belanja Barang', jumlah:100, ...over })

describe('PRIORITAS 1 Impor BKU + 1-klik distribusi', () => {
  it('BKU_DISTRIBUTORS 7 kategori', () => {
    expect(BKU_DISTRIBUTOR_KEYS).toEqual(['spj','konsumsi','honor','tukang','ekskul','kuota','transpor']); expect(BKU_DISTRIBUTORS.length).toBe(7)
  })
  it('autoGroupDraftsToSpj group per BNU + total + clean + re-derive', () => {
    const drafts = [ d({ id:'a', noBukti:'BNU1', uraian:'item1', jumlah:100 }), d({ id:'b', noBukti:'BNU1', uraian:'item2', jumlah:50 }), d({ id:'c', noBukti:'BNU2', uraian:'x', kategori:'konsumsi', jumlah:10 }) ]
    const r = autoGroupDraftsToSpj(drafts, [], [], {})
    const spj = r.transactions.find(t => t.noBukti === 'BNU1')!
    expect(spj.items!.length).toBe(2); expect(spj.items!.reduce((s, it) => s + it.harga, 0)).toBe(150); expect(r.addedCount).toBe(1); expect(r.transactions.some(t => t.noBukti === 'BNU2')).toBe(false)
  })
  it('autoDistributeAllDrafts results + unknown', () => {
    const drafts = [ d({ kategori:'spj' }), d({ kategori:'konsumsi', noBukti:'BNU2' }), d({ kategori:'zzz', noBukti:'BNU3' }) ]
    const r = autoDistributeAllDrafts(drafts, { activeMonth:'all' })
    expect(r.totalDrafts).toBe(3); expect(r.results.length).toBe(7); expect(r.unknownCats).toEqual([{ key:'zzz', count:1 }]); expect(r.results.find(x=>x.key==='spj')?.draftCount).toBe(1)
  })
})
