// ASIK — Fase 3: BUKTI FISIK penuh (kelengkapan + arsip + Audit BNU + laporan kurang) [additive]
import {
  type Evidence, type EvidenceLink, type EvidenceArchive, type EvidenceStatus, type EvidenceTargetType,
  type AuditEvent, type BkuDraft, type BkuLedgerRow, type Transaction, type AsikAppStateV1,
} from './schema'
import { kelengkapanStatus, missingEvidenceReport, evidenceFor, type KelengkapanResult } from './evidence'

// ---- Dokumen Kelengkapan my-app (12 item / 5 kategori) ----
export interface KelengkapanItem { kode: string; nama: string; kategori: string; required?: boolean }
export const KELENGKAPAN_KATEGORI = ['SIPLAH', 'Keuangan', 'Umum', 'Laporan', 'Blanko'] as const
export const DOKUMEN_KELENGKAPAN: KelengkapanItem[] = [
  { kode: 'siplah', nama: 'SIPLAH', kategori: 'SIPLAH', required: true },
  { kode: 'register_kas', nama: 'Register KAS', kategori: 'Keuangan', required: true },
  { kode: 'bap_kas', nama: 'BAP KAS', kategori: 'Keuangan', required: true },
  { kode: 'papan_bos', nama: 'Papan BOS', kategori: 'Keuangan', required: true },
  { kode: 'kritik_saran', nama: 'Kritik & Saran', kategori: 'Umum' },
  { kode: 'pengaduan', nama: 'Pengaduan', kategori: 'Umum' },
  { kode: 'cover_lpj', nama: 'Cover LPJ', kategori: 'Laporan', required: true },
  { kode: 'sekat_cover', nama: 'Sekat Cover', kategori: 'Laporan', required: true },
  { kode: 'realisasi_dana', nama: 'Realisasi Dana', kategori: 'Laporan', required: true },
  { kode: 'instrumen_bos', nama: 'Instrumen BOS', kategori: 'Laporan', required: true },
  { kode: 'daftar_hadir', nama: 'Daftar Hadir', kategori: 'Blanko' },
  { kode: 'surat_undangan', nama: 'Surat Undangan', kategori: 'Blanko' },
]
export const REQUIRED_KELENGKAPAN_KODE = DOKUMEN_KELENGKAPAN.filter(d => d.required).map(d => d.kode)

// ---- Kelengkapan terhadap evidence + dokumen kelengkapan ----
export interface KelengkapanReport {
  result: KelengkapanResult
  items: Array<{ kode: string; nama: string; kategori: string; ada: boolean; evidenceIds: string[] }>
  kurang: string[]
  lengkap: boolean
}

export function kelengkapanReport(opts: {
  requiredKinds?: string[]
  evidence?: Evidence[]
  links?: EvidenceLink[]
  targetType?: EvidenceTargetType
  targetId?: string
  kelengkapanKodes?: string[]   // my-app dokumen kelengkapan yang terpenuhi
  requiredKelengkapan?: string[]
}): KelengkapanReport {
  const evAll = opts.evidence ?? []
  const ev = (opts.targetType && opts.targetId) ? evidenceFor(evAll, opts.links ?? [], opts.targetType, opts.targetId) : evAll
  const result = kelengkapanStatus(opts.requiredKinds ?? [], ev)
  const haveKode = new Set(opts.kelengkapanKodes ?? [])
  const reqKode = opts.requiredKelengkapan ?? REQUIRED_KELENGKAPAN_KODE
  const items = DOKUMEN_KELENGKAPAN.map(d => ({ kode: d.kode, nama: d.nama, kategori: d.kategori, ada: haveKode.has(d.kode), evidenceIds: [] as string[] }))
  const kurangKode = reqKode.filter(k => !haveKode.has(k))
  return {
    result, items, kurang: [...result.kurang, ...kurangKode],
    lengkap: result.kurang.length === 0 && kurangKode.length === 0,
  }
}

// ---- Arsip fisik + digital ----
export function makeArchive(partial: Partial<EvidenceArchive> & Pick<EvidenceArchive, 'label'>): EvidenceArchive {
  return { id: partial.id || `ars-${Math.random().toString(36).slice(2)}`, ...partial }
}
export function retentionStatus(ev: Evidence, asOf: Date = new Date()): 'retained' | 'retention_due' | 'no_retention' {
  if (!ev.retentionUntil) return 'no_retention'
  const due = Date.parse(ev.retentionUntil)
  if (Number.isNaN(due)) return 'no_retention'
  return due <= asOf.getTime() ? 'retention_due' : 'retained'
}

// ---- Laporan bukti kurang / hilang ----
export interface BuktiKurangReport {
  missing: Evidence[]          // tidak_ada/rusak/perlu_verifikasi
  rusak: Evidence[]
  tidakAda: Evidence[]
  perluVerifikasi: Evidence[]
  kelengkapanKurang: string[]
}
export function laporanBuktiKurang(evidence: Evidence[], kelengkapanKurang: string[] = []): BuktiKurangReport {
  return {
    missing: missingEvidenceReport(evidence),
    rusak: evidence.filter(e => e.status === 'rusak'),
    tidakAda: evidence.filter(e => e.status === 'tidak_ada'),
    perluVerifikasi: evidence.filter(e => e.status === 'perlu_verifikasi'),
    kelengkapanKurang,
  }
}

// ---- Audit BNU (mirror spjjf cross-module; read-only) ----
export type BnuIssueType = 'nyasar' | 'dobel' | 'nominal_mismatch' | 'kurang_bukti' | 'kategori_mismatch' | 'bulan_mismatch'
export interface BnuIssue { type: BnuIssueType; bnu: string; bulanKey?: string; detail: string; refs?: string[] }

const BNU_RE = /^BNU/i
const monthKey = (iso?: string) => { const m = String(iso ?? '').match(/^(\d{4})-(\d{2})/); return m ? `${m[1]}-${m[2]}` : '' }

export function auditBnu(state: Pick<AsikAppStateV1, 'drafts' | 'bkuLedger' | 'transactions' | 'meetings' | 'transporItems' | 'honorPeriods' | 'tukangPeriods' | 'ekskulPeriods' | 'kuotaPeriods' | 'evidence' | 'evidenceLinks'>): BnuIssue[] {
  const issues: BnuIssue[] = []
  const drafts = state.drafts ?? []
  const ledger = state.bkuLedger ?? []
  const draftMonths = new Set(drafts.map(d => d.bulanKey || monthKey(d.tanggal)).filter(Boolean))
  const validCatBnu = new Set(drafts.map(d => `${d.kategori}||${d.bulanKey || monthKey(d.tanggal)}||${(d.noBukti || '').trim().toUpperCase()}`))

  // peta BNU dari ledger belanja
  const seen = new Map<string, BkuLedgerRow[]>()
  for (const r of ledger.filter(r => r.rowType === 'belanja' && r.noBukti)) {
    const k = `${r.bulanKey || monthKey(r.tanggal)}||${r.noBukti.trim().toUpperCase()}`
    seen.set(k, [...(seen.get(k) ?? []), r])
  }
  // dobel BNU
  for (const [k, rows] of seen) {
    if (rows.length > 1) { const [mk, bnu] = k.split('||'); issues.push({ type: 'dobel', bnu, bulanKey: mk, detail: `${rows.length} baris belanja dengan BNU sama`, refs: rows.map(r => r.id) }) }
  }

  // transactions BNU
  const txSeen = new Set<string>()
  for (const t of (state.transactions ?? [])) {
    const bnu = (t.noBukti ?? '').trim().toUpperCase(); const mk = t.bulanKey || monthKey(t.tanggal)
    if (!BNU_RE.test(bnu)) continue
    const key = `${mk}||${bnu}`
    if (draftMonths.has(mk) && !validCatBnu.has(`spj||${key}`)) issues.push({ type: 'nyasar', bnu, bulanKey: mk, detail: 'BNU transaksi tidak cocok kategori spj di BKU', refs: [t.id] })
    if (txSeen.has(key)) issues.push({ type: 'dobel', bnu, bulanKey: mk, detail: 'BNU transaksi ganda', refs: [t.id] })
    txSeen.add(key)
    // nominal mismatch vs drafts spj
    const g = drafts.filter(d => d.kategori === 'spj' && (d.bulanKey || monthKey(d.tanggal)) === mk && (d.noBukti || '').trim().toUpperCase() === bnu)
    if (g.length > 0) {
      const exp = g.reduce((s, r) => s + (Number(r.jumlah) || 0), 0)
      const cur = (t.items ?? []).reduce((s, it: any) => s + ((Number(it.vol) || 1) * (Number(it.harga) || 0)), 0)
      if (cur !== exp) issues.push({ type: 'nominal_mismatch', bnu, bulanKey: mk, detail: `total transaksi ${cur} != drafts ${exp}`, refs: [t.id] })
    }
    // kurang bukti fisik
    const hasEv = (state.evidenceLinks ?? []).some(l => l.targetType === 'transaction' && l.targetId === t.id)
    if (!hasEv) issues.push({ type: 'kurang_bukti', bnu, bulanKey: mk, detail: 'transaksi BNU tanpa bukti fisik tertaut', refs: [t.id] })
  }

  // modul lain BNU nyasar
  const checkMod = (rows: any[], keyOf: (x: any) => { bnu: string; mk: string; cat: string; id: string }) => {
    for (const x of rows ?? []) {
      const { bnu, mk, cat, id } = keyOf(x); const B = (bnu || '').trim().toUpperCase()
      if (!BNU_RE.test(B)) continue
      if (draftMonths.has(mk) && !validCatBnu.has(`${cat}||${mk}||${B}`)) issues.push({ type: 'nyasar', bnu: B, bulanKey: mk, detail: `BNU ${cat} tidak ada di BKU kategori`, refs: [id] })
    }
  }
  checkMod(state.meetings ?? [], m => ({ bnu: m.nomorBnu ?? '', mk: m.bulanKey || monthKey(m.tanggal), cat: 'konsumsi', id: m.id }))
  checkMod(state.transporItems ?? [], t => ({ bnu: t.nomorBnu ?? '', mk: t.bulanKey || monthKey((t as any).tanggal), cat: 'transpor', id: t.id }))
  for (const pk of ['honorPeriods', 'tukangPeriods', 'kuotaPeriods'] as const) {
    checkMod((state as any)[pk] ?? [], (p: any) => ({ bnu: p.nomorBnu ?? '', mk: p.bulanKey || monthKey(p.tanggal), cat: pk === 'honorPeriods' ? 'honor' : (pk === 'tukangPeriods' ? 'tukang' : 'kuota'), id: p.id }))
  }
  checkMod((state as any).ekskulPeriods ?? [], (p: any) => ({ bnu: p.nomorBnu ?? '', mk: p.bulanKey || monthKey(p.tanggal), cat: 'ekskul', id: p.id }))

  return issues
}

// ---- Audit trail (append-only) ----
export function appendAudit(log: AuditEvent[], ev: Omit<AuditEvent, 'id' | 'at'> & { id?: string; at?: string }): AuditEvent[] {
  return [...log, { id: ev.id || `aud-${Math.random().toString(36).slice(2)}`, at: ev.at || new Date().toISOString(), ...ev }]
}
export function auditFor(log: AuditEvent[], entity: string, entityId?: string): AuditEvent[] {
  return log.filter(a => a.entity === entity && (entityId === undefined || a.entityId === entityId))
}

// status helper
export function setEvidenceStatus(evidence: Evidence[], id: string, status: EvidenceStatus, verifiedBy?: string): Evidence[] {
  return evidence.map(e => e.id === id ? { ...e, status, verifiedBy, verifiedAt: new Date().toISOString(), updatedAt: new Date().toISOString() } : e)
}
