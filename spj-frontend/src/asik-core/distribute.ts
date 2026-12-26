// ASIK — PRIORITAS 1: Impor BKU + 1-klik distribusi (port spjjf `BKU_DISTRIBUTORS` + `autoGroupDraftsToSpj` + `autoDistributeAllDrafts`; PURE)
// `smartClassifyArkas2027` + `customArkasRules` (arkas.ts), `autoSyncPajakFromBku` + `sync*` (pajak.ts/sync.ts), `fiscalWorkspaces` (fiscal.ts).
import { type BkuDraft, type BkuKategori, type Transaction, type Vendor } from './schema'
import { getMonthKeyFromIso } from './helpers'

const draftMonth = (d: BkuDraft): string => d.bulanKey || getMonthKeyFromIso(d.tanggal)

export interface BkuDistributor { key: BkuKategori; label: string; filterLabel?: string; shortLabel: string; shortBtnLabel?: string; unit: string; preSync?: string | null; handler: string; openModule: string }

// 7 kategori `kategori` BKU → modul (mirror spjjf BKU_DISTRIBUTORS)
export const BKU_DISTRIBUTORS: BkuDistributor[] = [
  { key: 'spj', label: 'SPJ Barang/Jasa', filterLabel: 'SPJ Barang / Jasa / Modal', shortLabel: 'SPJ', shortBtnLabel: 'Kirim ke SPJ (Grup BNU)', unit: 'transaksi', preSync: null, handler: 'autoGroupDraftsToSpj', openModule: 'spj' },
  { key: 'konsumsi', label: 'Konsumsi Rapat', filterLabel: 'Konsumsi Rapat', shortLabel: 'Konsumsi', shortBtnLabel: 'Kirim ke Konsumsi Rapat', unit: 'rapat', preSync: null, handler: 'autoSendDraftsToKonsumsi', openModule: 'konsumsi' },
  { key: 'honor', label: 'Honor Guru/Tendik', filterLabel: 'Honor Guru & Tendik', shortLabel: 'Honor', shortBtnLabel: 'Kirim ke Honor', unit: 'periode', preSync: null, handler: 'autoSendDraftsToHonor', openModule: 'honor' },
  { key: 'tukang', label: 'Upah Tukang', filterLabel: 'Upah Tukang', shortLabel: 'Tukang', shortBtnLabel: 'Kirim ke Tukang', unit: 'periode', preSync: null, handler: 'autoSendDraftsToTukang', openModule: 'honor' },
  { key: 'ekskul', label: 'Pembina Ekskul', filterLabel: 'Pembina Ekskul', shortLabel: 'Ekskul', shortBtnLabel: 'Kirim ke Ekskul', unit: 'periode', preSync: null, handler: 'autoSendDraftsToEkskul', openModule: 'honor' },
  { key: 'kuota', label: 'Pulsa & Kuota', filterLabel: 'Pulsa & Kuota', shortLabel: 'Kuota', shortBtnLabel: 'Kirim ke Kuota', unit: 'periode', preSync: null, handler: 'autoSendDraftsToKuota', openModule: 'honor' },
  { key: 'transpor', label: 'Transpor & SPPD', filterLabel: 'Transpor & SPPD', shortLabel: 'Transpor', shortBtnLabel: 'Kirim ke Transpor', unit: 'perjalanan', preSync: null, handler: 'autoSendDraftsToTranspor', openModule: 'transpor' },
]
export const BKU_DISTRIBUTOR_KEYS = BKU_DISTRIBUTORS.map(d => d.key)

// PRIORITAS 1a — 1-klik SPJ: group `kategori==='spj'` per (bulanKey||noBukti BNU); re-derive `transactions`; clean nyasar/dobel; total.
export interface GroupToSpjOpts { targetMonths?: string[]; sourceDrafts?: BkuDraft[]; defaultVendorId?: string }

export function autoGroupDraftsToSpj(drafts: BkuDraft[], transactions: Transaction[], vendors: Vendor[] = [], opts: GroupToSpjOpts = {}): { transactions: Transaction[]; addedCount: number; updatedCount: number } {
  const source = Array.isArray(opts.sourceDrafts) ? opts.sourceDrafts
    : (Array.isArray(opts.targetMonths) ? drafts.filter(d => (opts.targetMonths as string[]).includes(draftMonth(d))) : drafts)
  const spj = source.filter(d => d.kategori === 'spj')
  if (spj.length === 0) return { transactions: transactions ?? [], addedCount: 0, updatedCount: 0 }

  const groups = new Map<string, { mKey: string; bnu: string; rows: BkuDraft[] }>(); const validSpjKeys = new Set<string>(); const scopeMonths = new Set<string>(); const allScopeMonths = new Set(source.map(draftMonth))
  spj.forEach(d => { const mKey = draftMonth(d); const bnu = String(d.noBukti || d.id).trim(); const key = `${mKey}||${bnu.toUpperCase()}`; scopeMonths.add(mKey); validSpjKeys.add(key); if (!groups.has(key)) groups.set(key, { mKey, bnu, rows: [] }); groups.get(key)!.rows.push(d) })

  const seen = new Set<string>(); let out = (transactions ?? []).filter(t => {
    const mKey = t.bulanKey || getMonthKeyFromIso(t.tanggal || ''); const bnu = String(t.noBukti || '').trim().toUpperCase(); const key = `${mKey}||${bnu}`
    if (allScopeMonths.has(mKey) && /^BNU/i.test(bnu) && !validSpjKeys.has(key)) return false
    if (seen.has(key)) return false; seen.add(key); return true
  })

  let addedCount = 0, updatedCount = 0; const defaultVendorId = opts.defaultVendorId ?? vendors[0]?.id ?? ''
  for (const { mKey, bnu, rows } of groups.values()) {
    const first = rows[0]; const expectedTotal = rows.reduce((s, r) => s + (Number(r.jumlah) || 0), 0)
    const uraianGabung = rows.length === 1 ? first.uraian : rows.map(r => r.uraian).slice(0, 3).join(', ') + (rows.length > 3 ? `, dkk (${rows.length} item)` : '')
    const items = rows.map(r => ({ nama: r.uraian, vol: 1, satuan: 'paket', harga: Number(r.jumlah) || 0 }))
    const idx = out.findIndex(t => (t.bulanKey || getMonthKeyFromIso(t.tanggal || '')) === mKey && String(t.noBukti || '').trim().toUpperCase() === bnu.toUpperCase())
    if (idx >= 0) {
      const ex = out[idx]; const curTotal = (ex.items ?? []).reduce((s: number, it: any) => s + ((Number(it.vol) || 1) * (Number(it.harga) || 0)), 0)
      if (curTotal !== expectedTotal || ex.tanggal !== first.tanggal) { out[idx] = { ...ex, tanggal: first.tanggal, program: first.program || ex.program, rekening: first.rekening || ex.rekening, jenis: first.jenis || ex.jenis, uraian: uraianGabung, tglPesanan: first.tanggal, tglBast: first.tanggal, tglKwitansi: first.tanggal, items }; updatedCount++ }
    } else {
      out.push({ id: `tx-${mKey}-${bnu}`.replace(/[^a-zA-Z0-9-]/g, '-'), bulanKey: mKey, jenis: first.jenis || 'Belanja Barang', noBukti: bnu, program: first.program || '03.03.06.', tanggal: first.tanggal, sumberDana: 'Bantuan Operasional Sekolah (BOS)', tahapLabel: 'Tahap I', rekening: first.rekening, vendorId: defaultVendorId, uraian: uraianGabung, noUrut: String(out.length + 1), kodeKategori: 'barang', kodeTahap: 'BOS-I', tglPesanan: first.tanggal, noPesanan: `${out.length + 1}/barang/BOS/2026`, tglBast: first.tanggal, noBast: `${out.length + 1}//BAST/barang/BOS/2026`, noShp: `${out.length + 1}//SHP/barang/BOS/2026`, tglKwitansi: first.tanggal, noKwitansi: `${out.length + 1}/KW/BOS/2026`, biayaKirim: 0, cetakLampiranGambar: true, photoLayout: '2', photos: [], items, taxes: [] })
      addedCount++
    }
  }
  return { transactions: out, addedCount, updatedCount }
}

// PRIORITAS 1b — `autoDistributeAllDrafts` struktur (handler disuntik; unknownCats; results/errors; scope).
export type DistributorHandler = (silent: boolean, targetMonths: string[] | null) => unknown
export function autoDistributeAllDrafts(drafts: BkuDraft[], opts: { targetMonths?: string[] | null; activeMonth?: string; handlers?: Partial<Record<BkuKategori, DistributorHandler>>; silent?: boolean } = {}): { totalDrafts: number; totalAdded: number; results: Array<{ key: string; shortLabel: string; draftCount: number }>; unknownCats: Array<{ key: string; count: number }>; errors: Array<{ key: string; error: string }>; scopeLabel: string } {
  const source = Array.isArray(opts.targetMonths) ? drafts.filter(d => (opts.targetMonths as string[]).includes(draftMonth(d))) : drafts
  const known = new Set(BKU_DISTRIBUTOR_KEYS); const unknownMap: Record<string, number> = {}
  source.forEach(d => { const k = String(d.kategori || '').trim(); if (k && !known.has(k as BkuKategori)) unknownMap[k] = (unknownMap[k] || 0) + 1 })
  const unknownCats = Object.entries(unknownMap).map(([key, count]) => ({ key, count }))
  if (source.length === 0) return { totalDrafts: 0, totalAdded: 0, results: [], unknownCats, errors: [], scopeLabel: opts.activeMonth || 'all' }
  const results: Array<{ key: string; shortLabel: string; draftCount: number }> = []; const errors: Array<{ key: string; error: string }> = []; let totalAdded = 0
  for (const dist of BKU_DISTRIBUTORS) {
    const draftCount = source.filter(d => d.kategori === dist.key).length
    try { const r = opts.handlers?.[dist.key]?.(!!opts.silent, opts.targetMonths ?? null); if (typeof r === 'number') totalAdded += r; results.push({ key: dist.key, shortLabel: dist.shortLabel, draftCount }) }
    catch (e) { errors.push({ key: dist.key, error: String((e as Error)?.message || e) }) }
  }
  return { totalDrafts: source.length, totalAdded, results, unknownCats, errors, scopeLabel: opts.activeMonth || 'all' }
}
