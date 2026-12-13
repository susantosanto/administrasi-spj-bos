// ASIK — Fase 13a: PajakItem + autoSyncPajakFromBku (port spjjf; additive; pure)
import { type BkuDraft, type BkuLedgerRow, type MonthKey } from './schema'
import { getMonthKeyFromIso } from './helpers'

export type JenisPajak = 'pph21' | 'pph22' | 'ppn' | 'pph23'

export interface PajakItem {
  id: string
  syncKey?: string
  bnuKey?: string
  bulanKey: MonthKey
  tanggalBku?: string
  noBukti?: string
  program?: string
  rekening?: string
  uraianPajak?: string
  nilaiBelanja?: number
  jenisPajak: JenisPajak
  nominalPajak: number
  tanggalBayar?: string
  ntpn?: string
  kodeBilling?: string
  keterangan?: string
  isManual?: boolean
}

export interface PajakConfig { periodeFilter: string; modeRincian: 'per_item' | 'per_bnu' | string; tampilBulanKosong: boolean; kotaTtd: string; tanggalTtd: string }

export function defaultPajakConfig(kota?: string): PajakConfig { return { periodeFilter: 'all', modeRincian: 'per_item', tampilBulanKosong: true, kotaTtd: (kota || 'BANDUNG BARAT').toUpperCase(), tanggalTtd: '' } }

export function sanitizePajakConfig(c: unknown, kota?: string): PajakConfig {
  const o = (c && typeof c === 'object') ? c as Record<string, unknown> : {}
  return {
    periodeFilter: typeof o.periodeFilter === 'string' ? o.periodeFilter : 'all',
    modeRincian: typeof o.modeRincian === 'string' ? o.modeRincian : 'per_item',
    tampilBulanKosong: typeof o.tampilBulanKosong === 'boolean' ? o.tampilBulanKosong : true,
    kotaTtd: typeof o.kotaTtd === 'string' && o.kotaTtd ? o.kotaTtd : (kota || 'BANDUNG BARAT').toUpperCase(),
    tanggalTtd: typeof o.tanggalTtd === 'string' ? o.tanggalTtd : '',
  }
}

export function sanitizePajakItem(p: unknown, idx = 0): PajakItem | null {
  if (!p || typeof p !== 'object') return null
  const o = p as Record<string, unknown>
  const jp = String(o.jenisPajak ?? 'pph23')
  return {
    id: String(o.id ?? `pjk-${idx}`),
    syncKey: o.syncKey === undefined ? undefined : String(o.syncKey),
    bnuKey: o.bnuKey === undefined ? undefined : String(o.bnuKey),
    bulanKey: String(o.bulanKey ?? getMonthKeyFromIso(String(o.tanggalBku ?? ''))),
    tanggalBku: o.tanggalBku === undefined ? undefined : String(o.tanggalBku),
    noBukti: o.noBukti === undefined ? undefined : String(o.noBukti),
    program: o.program === undefined ? undefined : String(o.program),
    rekening: o.rekening === undefined ? undefined : String(o.rekening),
    uraianPajak: o.uraianPajak === undefined ? undefined : String(o.uraianPajak),
    nilaiBelanja: o.nilaiBelanja === undefined ? undefined : Math.round(Number(o.nilaiBelanja) || 0),
    jenisPajak: (['pph21', 'pph22', 'ppn', 'pph23'].includes(jp) ? jp : 'pph23') as JenisPajak,
    nominalPajak: Math.round(Number(o.nominalPajak) || 0),
    tanggalBayar: typeof o.tanggalBayar === 'string' ? o.tanggalBayar : '',
    ntpn: typeof o.ntpn === 'string' ? o.ntpn : '',
    kodeBilling: typeof o.kodeBilling === 'string' ? o.kodeBilling : '',
    keterangan: typeof o.keterangan === 'string' ? o.keterangan : '',
    isManual: o.isManual === true,
  }
}

export function detectTaxTypeFromUraian(uraian: string): JenisPajak {
  const u = String(uraian || '').toLowerCase()
  if (/pph\s*(pasal\s*)?21\b/.test(u)) return 'pph21'
  if (/pph\s*(pasal\s*)?22\b/.test(u)) return 'pph22'
  if (/\bppn\b/.test(u)) return 'ppn'
  return 'pph23'
}
export function detectTaxRateFromUraian(uraian: string, taxType: JenisPajak): number {
  const m = String(uraian || '').match(/(\d+(?:[.,]\d+)?)\s*%/)
  if (m) { const pct = parseFloat(m[1].replace(',', '.')); if (pct > 0 && pct <= 50) return pct / 100 }
  if (taxType === 'ppn') return 0.11; if (taxType === 'pph22') return 0.015; if (taxType === 'pph21') return 0.05; return 0.02
}

const draftMonth = (d: BkuDraft): string => d.bulanKey || getMonthKeyFromIso(d.tanggal)

export function extractBkuTaxSourceRows(bkuLedger: BkuLedgerRow[]): BkuLedgerRow[] {
  const ledger = bkuLedger ?? []
  const setor = ledger.filter(r => r.rowType === 'pajak' && (Number(r.pengeluaran) || 0) > 0 && !/pajak\s+bunga/i.test(String(r.uraian || '')))
  if (setor.length > 0) return setor
  return ledger.filter(r => r.rowType === 'pajak' && (Number(r.penerimaan) || 0) > 0 && !/pajak\s+bunga/i.test(String(r.uraian || '')))
}

export interface AutoSyncPajakOpts { modeRincian?: 'per_item' | 'per_bnu' | string; forceRebuild?: boolean }

// pure autoSyncPajakFromBku → returns pajakItems; preserves manual + userMeta; (syncHonorTaxes/syncPajakRekap hooks di Fase 13b)
export function autoSyncPajakFromBku(drafts: BkuDraft[], bkuLedger: BkuLedgerRow[], existingPajak: PajakItem[] = [], opts: AutoSyncPajakOpts = {}): PajakItem[] {
  const modeRincian = opts.modeRincian ?? 'per_item'
  const forceRebuild = !!opts.forceRebuild
  const taxRows = extractBkuTaxSourceRows(bkuLedger)
  const prevByKey = new Map<string, { tanggalBayar: string; ntpn: string; kodeBilling: string; keterangan: string }>()
  const prevByIdx: Array<{ tanggalBayar: string; ntpn: string; kodeBilling: string; keterangan: string }> = []
  for (const it of existingPajak) {
    if (it.isManual && !forceRebuild) continue
    const meta = { tanggalBayar: it.tanggalBayar || '', ntpn: it.ntpn || '', kodeBilling: it.kodeBilling || '', keterangan: it.keterangan || '' }
    if (it.syncKey) prevByKey.set(it.syncKey, meta); if (it.bnuKey) prevByKey.set(it.bnuKey, meta); prevByIdx.push(meta)
  }
  const manualItems = forceRebuild ? [] : existingPajak.filter(it => it.isManual)
  const usedDraftIds = new Set<string>(); const built: PajakItem[] = []

  taxRows.forEach((tr, tIdx) => {
    const mk = tr.bulanKey || getMonthKeyFromIso(tr.tanggal)
    const taxAmt = Math.round(Number(tr.pengeluaran || tr.penerimaan) || 0); if (taxAmt <= 0) return
    const jenisPajak = detectTaxTypeFromUraian(tr.uraian); const rate = detectTaxRateFromUraian(tr.uraian, jenisPajak); const expectedBelanja = rate > 0 ? Math.round(taxAmt / rate) : 0
    let candidates = drafts.filter(d => !usedDraftIds.has(d.id) && draftMonth(d) === mk && (!tr.program || d.program === tr.program) && (!tr.rekening || d.rekening === tr.rekening))
    if (candidates.length === 0 && tr.rekening) candidates = drafts.filter(d => !usedDraftIds.has(d.id) && draftMonth(d) === mk && d.rekening === tr.rekening)
    let matchedDrafts: BkuDraft[] = []
    if (candidates.length > 0) {
      const byBnu: Record<string, BkuDraft[]> = {}
      candidates.forEach(d => { const bk = d.noBukti || d.id; (byBnu[bk] = byBnu[bk] || []).push(d) })
      const groups = Object.values(byBnu)
      groups.sort((a, b) => {
        const sumA = a.reduce((s, x) => s + (Number(x.jumlah) || 0), 0); const sumB = b.reduce((s, x) => s + (Number(x.jumlah) || 0), 0)
        return (Math.abs(sumA - expectedBelanja) + (a[0].tanggal === tr.tanggal ? 0 : 5000)) - (Math.abs(sumB - expectedBelanja) + (b[0].tanggal === tr.tanggal ? 0 : 5000))
      })
      matchedDrafts = groups[0] || []; matchedDrafts.forEach(d => usedDraftIds.add(d.id))
    }
    const cleanFallbackUraian = String(tr.uraian || '').replace(/^(setor|terima|pungut|potong)\s+(pph\s*(pasal\s*)?\d+|ppn)\s*(\d+([.,]\d+)?%\s*)?/i, '').trim() || tr.uraian || 'Pembayaran Pajak BOSP'

    if (modeRincian === 'per_item' && matchedDrafts.length > 0) {
      const sumBelanja = matchedDrafts.reduce((s, x) => s + (Number(x.jumlah) || 0), 0); let allocatedTax = 0
      matchedDrafts.forEach((d, dIdx) => {
        const isLast = dIdx === matchedDrafts.length - 1; const nilaiBel = Math.round(Number(d.jumlah) || 0)
        const itemTax = isLast ? Math.max(0, taxAmt - allocatedTax) : (sumBelanja > 0 ? Math.round((taxAmt * nilaiBel) / sumBelanja) : Math.round(taxAmt / matchedDrafts.length))
        allocatedTax += itemTax
        const syncKey = `item-${mk}-${d.noBukti || tIdx}-${dIdx}-${d.uraian}`; const bnuKey = `bnu-${mk}-${d.noBukti || tIdx}`
        const prev = prevByKey.get(syncKey) || prevByKey.get(bnuKey) || prevByIdx[built.length] || { tanggalBayar: '', ntpn: '', kodeBilling: '', keterangan: '' }
        built.push({ id: `pjk-${mk}-${tIdx}-${dIdx}`, syncKey, bnuKey, bulanKey: mk, tanggalBku: d.tanggal || tr.tanggal, noBukti: d.noBukti || tr.noBukti || '-', program: d.program || tr.program || '', rekening: d.rekening || tr.rekening || '', uraianPajak: d.uraian || cleanFallbackUraian, nilaiBelanja: nilaiBel, jenisPajak, nominalPajak: itemTax, tanggalBayar: prev.tanggalBayar || '', ntpn: prev.ntpn || '', kodeBilling: prev.kodeBilling || '', keterangan: prev.keterangan || '', isManual: false })
      })
    } else {
      const sumBelanja = matchedDrafts.reduce((s, x) => s + (Number(x.jumlah) || 0), 0) || expectedBelanja
      const bnu = matchedDrafts[0]?.noBukti || tr.noBukti || '-'; let combinedUraian = cleanFallbackUraian
      if (matchedDrafts.length === 1) combinedUraian = matchedDrafts[0].uraian
      else if (matchedDrafts.length > 1) { const hasMakan = matchedDrafts.some(d => /\bmakan\b/i.test(d.uraian)); const hasSnack = matchedDrafts.some(d => /\bsnack\b/i.test(d.uraian)); combinedUraian = hasMakan && hasSnack ? matchedDrafts[0].uraian.replace(/\((makan|snack)\)/i, '(makan & snack)') : matchedDrafts.map(d => d.uraian).join(' + ') }
      const bnuKey = `bnu-${mk}-${bnu}-${tIdx}`; const prev = prevByKey.get(bnuKey) || prevByIdx[built.length] || { tanggalBayar: '', ntpn: '', kodeBilling: '', keterangan: '' }
      built.push({ id: `pjk-${mk}-${tIdx}`, syncKey: bnuKey, bnuKey, bulanKey: mk, tanggalBku: matchedDrafts[0]?.tanggal || tr.tanggal, noBukti: bnu, program: matchedDrafts[0]?.program || tr.program || '', rekening: matchedDrafts[0]?.rekening || tr.rekening || '', uraianPajak: combinedUraian, nilaiBelanja: sumBelanja, jenisPajak, nominalPajak: taxAmt, tanggalBayar: prev.tanggalBayar || '', ntpn: prev.ntpn || '', kodeBilling: prev.kodeBilling || '', keterangan: prev.keterangan || '', isManual: false })
    }
  })
  return [...built, ...manualItems]
}

// ---- `spjjf helpers.js computePajakTotals` (port penuh; pure) ----
export interface PajakTotals { belanja: number; pph21: number; pph22: number; pph23: number; ppn: number; totalPajak: number }

export function computePajakTotals(list: PajakItem[] = []): PajakTotals {
  let belanja = 0, pph21 = 0, pph22 = 0, pph23 = 0, ppn = 0
  list.forEach(it => {
    const nom = Math.round(Number(it.nominalPajak) || 0)
    belanja += Math.round(Number(it.nilaiBelanja) || 0)
    if (it.jenisPajak === 'pph21') pph21 += nom
    else if (it.jenisPajak === 'pph22') pph22 += nom
    else if (it.jenisPajak === 'ppn') ppn += nom
    else pph23 += nom
  })
  return { belanja, pph21, pph22, pph23, ppn, totalPajak: pph21 + pph22 + pph23 + ppn }
}

// ---- `spjjf helpers.js getFilteredPajakItems` (port penuh; appState disuntik) ----
// DEVIASI: sync-otomatis dari BKU saat list kosong TIDAK dijalankan di sini (butuh side-effect
// penyimpanan); pemanggil yang bertanggung jawab memanggil `autoSyncPajakFromBku` lebih dulu.
export function getFilteredPajakItems(items: PajakItem[] = [], cfg: PajakConfig, activeMonth?: string): PajakItem[] {
  const list = Array.isArray(items) ? items : []
  const pf = cfg?.periodeFilter || 'all'
  if (pf === 'smt1') {
    return list.filter(it => { const m = parseInt(String(it.bulanKey || '').slice(5, 7), 10); return m >= 1 && m <= 6 })
  }
  if (pf === 'smt2') {
    return list.filter(it => { const m = parseInt(String(it.bulanKey || '').slice(5, 7), 10); return m >= 7 && m <= 12 })
  }
  if (pf === 'active_month' && activeMonth && activeMonth !== 'all') {
    return list.filter(it => it.bulanKey === activeMonth)
  }
  return list
}
