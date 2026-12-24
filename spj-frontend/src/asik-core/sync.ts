// ASIK — Fase 1a: pajak sync (syncHonorTaxesToPajakRekap + syncPajakRekapToTransactions + syncSpjTxTaxesToPajakRekap; port spjjf; PURE)
import { type PajakItem } from './pajak'
import { type Transaction, type HonorPeriod, type HonorRecipient } from './schema'
import { getMonthKeyFromIso } from './helpers'

export function mapPajakCodeToSpjLabel(code?: string): string {
  if (code === 'pph21') return 'PPh 21 (5%)'; if (code === 'pph22') return 'PPh 22 (1.5%)'; if (code === 'ppn') return 'PPN 11%'; return 'PPh 23 (2%)'
}
export function mapSpjLabelToPajakCode(label?: string): string {
  const s = String(label || '').toLowerCase(); if (s.includes('ppn')) return 'ppn'; if (s.includes('21')) return 'pph21'; if (s.includes('22')) return 'pph22'; if (s.includes('23')) return 'pph23'; return ''
}

export function calcTxTotals(tx: Transaction): { bruto: number; pajak: number; netto: number } {
  const bruto = (tx.items || []).reduce((s: number, it: any) => s + Math.round((Number(it.vol) || 0) * (Number(it.harga) || 0)), 0)
  const pajak = (tx.taxes || []).reduce((s: number, t: any) => s + Math.round(Number(t.nominal) || 0), 0)
  return { bruto, pajak, netto: bruto - pajak }
}
export function calcHonorRecipient(r: HonorRecipient): { bruto: number; pajak: number; netto: number } {
  const vol = Math.max(0, Number(r.volume) || 0); const tarif = Math.max(0, Number(r.tarif) || 0); const pph = Math.max(0, Number(r.pphPersen) || 0)
  const bruto = Math.round(vol * tarif); const pajak = Math.round(bruto * (pph / 100)); return { bruto, pajak, netto: bruto - pajak }
}
export function getActiveHonorTotals(customRecs: HonorRecipient[] | null = null, fallback: HonorRecipient[] = []): { count: number; bruto: number; pajak: number; netto: number } {
  const list = Array.isArray(customRecs) ? customRecs : fallback; const active = (list || []).filter(r => r.aktif !== false)
  return active.reduce((acc, r) => { const c = calcHonorRecipient(r); acc.count++; acc.bruto += c.bruto; acc.pajak += c.pajak; acc.netto += c.netto; return acc }, { count: 0, bruto: 0, pajak: 0, netto: 0 })
}

const mkOf = (o: { bulanKey?: string; tanggal?: string; tanggalLunas?: string }): string => o.bulanKey || getMonthKeyFromIso(o.tanggal || o.tanggalLunas || '')

// syncPajakRekapToTransactions → returns {transactions, updatedCount}
export function syncPajakRekapToTransactions(transactions: Transaction[], pajakList: PajakItem[]): { transactions: Transaction[]; updatedCount: number } {
  const byBnuMonth = new Map<string, Map<string, { pajakCode: string; jenis: string; nominal: number; ntpns: string[]; billings: string[]; tanggalBayar: string }>>()
  for (const it of pajakList ?? []) {
    const bnu = String(it.noBukti || '').trim().toUpperCase(); const mk = String(it.bulanKey || '').trim()
    if (!bnu || bnu === '-' || bnu === 'BNU-') continue
    const gk = `${mk}::${bnu}`; if (!byBnuMonth.has(gk)) byBnuMonth.set(gk, new Map())
    const typeMap = byBnuMonth.get(gk)!; const code = it.jenisPajak || 'pph23'
    if (!typeMap.has(code)) typeMap.set(code, { pajakCode: code, jenis: mapPajakCodeToSpjLabel(code), nominal: 0, ntpns: [], billings: [], tanggalBayar: '' })
    const entry = typeMap.get(code)!; entry.nominal += Math.max(0, Math.round(Number(it.nominalPajak) || 0))
    const ntpn = String(it.ntpn || '').trim().toUpperCase(); if (ntpn && !entry.ntpns.includes(ntpn)) entry.ntpns.push(ntpn)
    const bill = String(it.kodeBilling || '').trim(); if (bill && !entry.billings.includes(bill)) entry.billings.push(bill)
    if (it.tanggalBayar && !entry.tanggalBayar) entry.tanggalBayar = it.tanggalBayar
  }
  let updatedCount = 0
  const out = (transactions ?? []).map(tx => {
    const t: Transaction = { ...tx, taxes: Array.isArray(tx.taxes) ? [...tx.taxes] : [] }
    const bnu = String(t.noBukti || '').trim().toUpperCase(); if (!bnu || bnu === '-') return t
    const mk = mkOf(t); const gk = `${mk}::${bnu}`; const typeMap = byBnuMonth.get(gk); const curTaxes = (t.taxes || []) as any[]
    if (!typeMap || typeMap.size === 0) { const hadSynced = curTaxes.some(x => x && x.syncedFromPajak); if (hadSynced) { t.taxes = curTaxes.filter(x => !x.syncedFromPajak); updatedCount++ } return t }
    const preservedOtherTaxes = curTaxes.filter(x => { const c = mapSpjLabelToPajakCode(x?.jenis); return !c && !x?.syncedFromPajak })
    const nextDjpTaxes: any[] = []
    curTaxes.forEach(x => { const c = mapSpjLabelToPajakCode(x?.jenis); if (c && !typeMap.has(c) && !x?.syncedFromPajak) nextDjpTaxes.push(x) })
    typeMap.forEach(entry => { if (entry.nominal <= 0) return; nextDjpTaxes.push({ jenis: entry.jenis, nominal: entry.nominal, ntpn: entry.ntpns.join(', '), kodeBilling: entry.billings.join(', '), tanggalBayar: entry.tanggalBayar || '', syncedFromPajak: true }) })
    t.taxes = nextDjpTaxes.concat(preservedOtherTaxes); updatedCount++; return t
  })
  return { transactions: out, updatedCount }
}

// syncHonorTaxesToPajakRekap → returns pajakItems (honor PPh21; groups honor/tukang/ekskul)
export function syncHonorTaxesToPajakRekap(pajakItems: PajakItem[], honorPeriods: HonorPeriod[], tukangPeriods: HonorPeriod[], ekskulPeriods: HonorPeriod[]): PajakItem[] {
  let list = [...(pajakItems ?? [])]
  const groups = [{ list: honorPeriods || [], label: 'Honorarium Guru/Tendik' }, { list: tukangPeriods || [], label: 'Upah Tukang / Pemeliharaan' }, { list: ekskulPeriods || [], label: 'Honor Pembina Ekstrakurikuler' }]
  groups.forEach(g => {
    g.list.forEach((per: any) => {
      const bnu = String(per.nomorBnu || '').trim().toUpperCase(); const mk = per.bulanKey || ''
      if (!bnu || bnu === '-' || !mk) return
      const totH = getActiveHonorTotals(per.recipients || [], []); const totalBruto = totH.bruto; const totalPph = totH.pajak
      const idx = list.findIndex(p => p.bulanKey === mk && String(p.noBukti || '').trim().toUpperCase() === bnu && p.jenisPajak === 'pph21')
      if (totalPph > 0) {
        if (idx < 0) list.push({ id: `pjk-hnr-${per.id || Date.now()}`, syncKey: '', bnuKey: `bnu-${mk}-${bnu}`, bulanKey: mk, tanggalBku: per.tanggalLunas || `${mk}-25`, noBukti: per.nomorBnu, program: per.kodeProgram || per.program || '', rekening: per.kodeRekening || '', uraianPajak: per.uraian || g.label, nilaiBelanja: totalBruto, jenisPajak: 'pph21', nominalPajak: totalPph, tanggalBayar: '', ntpn: '', kodeBilling: '', keterangan: 'PPh 21 Honor', isManual: true, sourceHonorId: per.id })
        else if ((list[idx] as any).sourceHonorId === per.id) list[idx] = { ...list[idx], nilaiBelanja: totalBruto, nominalPajak: totalPph }
      } else if (idx >= 0 && (list[idx] as any).sourceHonorId === per.id) { list = list.filter(x => x.id !== list[idx].id) }
    })
  })
  return list
}

// syncSpjTxTaxesToPajakRekap → returns {pajakItems, transaction}
export function syncSpjTxTaxesToPajakRekap(tx: Transaction, pajakItems: PajakItem[]): { pajakItems: PajakItem[]; transaction: Transaction } {
  let list = [...(pajakItems ?? [])]; const t = { ...tx, taxes: Array.isArray(tx.taxes) ? [...tx.taxes] : [] } as any
  const bnu = String(t.noBukti || '').trim().toUpperCase(); if (!bnu || bnu === '-') return { pajakItems: list, transaction: t }
  const mk = mkOf(t); const bruto = calcTxTotals(t).bruto; const activeCodes = new Set<string>()
  ;(t.taxes || []).forEach((tax: any, idx: number) => {
    const code = mapSpjLabelToPajakCode(tax?.jenis); const nom = Math.max(0, Math.round(Number(tax?.nominal) || 0)); if (!code || nom <= 0) return
    activeCodes.add(code)
    const matching = list.filter(p => p.bulanKey === mk && String(p.noBukti || '').trim().toUpperCase() === bnu && (p.jenisPajak || 'pph23') === code)
    if (matching.length === 0) {
      list.push({ id: `pjk-spj-${t.id || Date.now()}-${code}-${idx}`, syncKey: '', bnuKey: `bnu-${mk}-${bnu}`, bulanKey: mk, tanggalBku: t.tanggal || `${mk}-15`, noBukti: t.noBukti, program: '', rekening: t.rekening || '', uraianPajak: t.uraian || 'Belanja Barang/Jasa SPJ', nilaiBelanja: bruto, jenisPajak: code as any, nominalPajak: nom, tanggalBayar: tax.tanggalBayar || '', ntpn: String(tax.ntpn || '').trim().toUpperCase(), kodeBilling: String(tax.kodeBilling || '').trim(), keterangan: 'Sinkron SPJ', isManual: true, sourceSpjTxId: t.id })
      tax.syncedFromPajak = true
    } else {
      if (matching.length === 1) matching[0].nominalPajak = nom
      if (tax.ntpn !== undefined) { const c = String(tax.ntpn || '').trim().toUpperCase(); matching.forEach(r => { r.ntpn = c }) }
      if (tax.kodeBilling !== undefined) { const c = String(tax.kodeBilling || '').trim(); matching.forEach(r => { r.kodeBilling = c }) }
      if (tax.tanggalBayar !== undefined && tax.tanggalBayar) matching.forEach(r => { r.tanggalBayar = tax.tanggalBayar })
    }
  })
  list = list.filter(p => !((p as any).sourceSpjTxId === t.id && !activeCodes.has(p.jenisPajak || 'pph23')))
  return { pajakItems: list, transaction: t }
}
