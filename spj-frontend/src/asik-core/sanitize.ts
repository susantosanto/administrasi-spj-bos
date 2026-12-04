// ASIK — sanitizeState (Fase 0 subset; reuse invariants spjjf + my-app; belum parity penuh)
import {
  ASIK_APP, ASIK_SCHEMA, ASIK_VERSION, BKU_KATEGORI, BKU_ROW_TYPE, PAPER_SIZES,
  type AsikAppStateV1, type BkuDraft, type BkuLedgerRow, type BkuKategori, type BkuRowType,
  type PaperSize, type Transaction, type HonorPeriod, type TransporItem, type FiscalWorkspace, type Rkas12,
  type Evidence, type EvidenceLink, type EvidenceArchive, type AuditEvent, type CustomArkasRule,
} from './schema'
import { getMonthKeyFromIso, int, nonNeg, num, parseIdNumber } from './helpers'
import { sanitizePajakItem } from './pajak'
import { BOSP_12_KOMPONEN_MASTER } from './bosp12'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d)

const KATEGORI_SET = new Set<string>(BKU_KATEGORI)
const ROWTYPE_SET = new Set<string>(BKU_ROW_TYPE)

export function getDefaultRkas12(): Rkas12 {
  return { tahun: '2026', pagu: 0, viewMode: 'rkas', sourceLabel: '', kotaTtd: '', tglDok: '', tglVerif: '', pengawasNama: '', pengawasNip: '', items: [] }
}

export function getDefaultState(): AsikAppStateV1 {
  const now = new Date().toISOString()
  return {
    schema: ASIK_SCHEMA, version: ASIK_VERSION, app: ASIK_APP, updatedAt: now,
    paperSize: 'F4', activeMonth: 'all', school: {}, employees: [], vendors: [], pejabat: [],
    drafts: [], bkuLedger: [], transactions: [], meetings: [],
    honorPeriods: [], tukangPeriods: [], ekskulPeriods: [], kuotaPeriods: [],
    transporItems: [], rkas12: getDefaultRkas12(), pajakItems: [], customArkasRules: [],
    fiscalWorkspaces: {}, evidence: [], evidenceLinks: [], evidenceArchive: [], audit: [],
    // tidak ada data nyata / secret di default
  }
}

function isEkskulAhliRow(rek: unknown, ur: unknown): boolean {
  const r = String(rek ?? '').replace(/\s+/g, '')
  const u = String(ur ?? '')
  return /^5\.1\.02\.02\.01\.0029$/.test(r) || /\b(pemutakhiran\s+data\s+wilayah|beban\s+jasa\s+tenaga\s+ahli)\b/i.test(u)
}

export function sanitizeDraft(d: unknown): BkuDraft {
  const o = isObj(d) ? d : {}
  const tanggal = str(o.tanggal)
  const kategoriRaw = str(o.kategori)
  const forceEkskul = isEkskulAhliRow(o.rekening, o.uraian)
  return {
    ...o,
    id: str(o.id) || `dr-${Math.random().toString(36).slice(2)}`,
    tanggal,
    bulanKey: str(o.bulanKey) || getMonthKeyFromIso(tanggal),
    program: str(o.program),
    rekening: str(o.rekening),
    noBukti: str(o.noBukti),
    uraian: str(o.uraian),
    kategori: (forceEkskul ? 'ekskul' : (KATEGORI_SET.has(kategoriRaw) ? kategoriRaw : 'spj')) as BkuKategori,
    jenis: forceEkskul ? 'Honor Pembina Ekskul' : (str(o.jenis) || 'Belanja Barang'),
    jumlah: parseIdNumber(o.jumlah),
  }
}

export function sanitizeLedgerRow(r: unknown, idx: number, prevSaldo: number): BkuLedgerRow {
  const o = isObj(r) ? r : {}
  const penerimaan = parseIdNumber(o.penerimaan)
  const pengeluaran = parseIdNumber(o.pengeluaran)
  const rType = (ROWTYPE_SET.has(str(o.rowType)) ? str(o.rowType) : (pengeluaran > 0 ? 'belanja' : 'lainnya')) as BkuRowType
  const hasSaldo = o.saldo !== undefined && o.saldo !== null && String(o.saldo).trim() !== ''
  const saldo = hasSaldo ? parseIdNumber(o.saldo) : prevSaldo + penerimaan - pengeluaran
  const tanggal = str(o.tanggal) || '2026-01-01'
  const forceEkskul = rType === 'belanja' && isEkskulAhliRow(o.rekening, o.uraian)
  return {
    ...o,
    id: str(o.id) || `led-${idx + 1}`,
    no: int(o.no) || idx + 1,
    tanggal,
    bulanKey: str(o.bulanKey) || getMonthKeyFromIso(tanggal),
    program: str(o.program), rekening: str(o.rekening), noBukti: str(o.noBukti), uraian: str(o.uraian),
    penerimaan, pengeluaran, saldo,
    rowType: rType,
    kategori: forceEkskul ? 'ekskul' : str(o.kategori),
    jenis: forceEkskul ? 'Honor Pembina Ekskul' : str(o.jenis),
  }
}

const PHOTO_LAYOUTS = new Set(['1', '2', '4'])

export function sanitizeTransaction(t: unknown): Transaction {
  const o = isObj(t) ? t : {}
  const tanggal = str(o.tanggal)
  return {
    ...o,
    id: str(o.id),
    bulanKey: str(o.bulanKey) || getMonthKeyFromIso(tanggal),
    cetakLampiranGambar: o.cetakLampiranGambar !== false,
    photoLayout: PHOTO_LAYOUTS.has(String(o.photoLayout ?? '2')) ? String(o.photoLayout ?? '2') : '2',
    photos: arr(o.photos),
    items: arr(o.items).map(it => { const i = isObj(it) ? it : {}; return { nama: str(i.nama), vol: num(i.vol) || 1, satuan: str(i.satuan), harga: int(i.harga) } }),
    taxes: arr(o.taxes),
  }
}

export function sanitizeHonorPeriod(p: unknown, fallbackRecipients: unknown[] = []): HonorPeriod {
  const o = isObj(p) ? p : {}
  const tanggal = str(o.tanggal) || str(o.tanggalLunas)
  const recipients = arr(o.recipients).length > 0 ? arr(o.recipients) : fallbackRecipients
  return {
    ...o,
    id: str(o.id),
    tanggal,
    tanggalLunas: str(o.tanggalLunas) || str(o.tanggal),
    bulanKey: str(o.bulanKey) || getMonthKeyFromIso(tanggal),
    recipients: recipients.map(r => { const x = isObj(r) ? r : {}; return { ...x, id: str(x.id), aktif: x.aktif !== false, volume: num(x.volume) || 1, tarif: int(x.tarif), pphPersen: num(x.pphPersen) } }),
  }
}

export function sanitizeTranspor(t: unknown): TransporItem {
  const o = isObj(t) ? t : {}
  const clampN = (v: unknown, d: number, lo: number, hi: number) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d)
  return {
    ...o, id: str(o.id),
    bulanKey: str(o.bulanKey) || getMonthKeyFromIso(str(o.tanggal)),
    participants: arr(o.participants),
    visumStamp: str(o.visumStamp),
    visumStampSize: clampN(o.visumStampSize, 120, 50, 240),
    visumStampOffsetX: clampN(o.visumStampOffsetX, 0, -80, 80),
    visumStampOffsetY: clampN(o.visumStampOffsetY, 0, -50, 60),
    visumStampLeft: o.visumStampLeft !== false, visumStampRight: o.visumStampRight !== false, visumStampBlend: o.visumStampBlend !== false,
  }
}

export function sanitizeRkas12(r: unknown, defTahun = '2026'): Rkas12 {
  const o = isObj(r) ? r : {}
  const inItems = arr(o.items)
  // merge `BOSP_12_KOMPONEN_MASTER` (match kode padded; uraian dari master; operasi/modal custom; defaultOp/Mod bila tidak ada custom)
  const items = BOSP_12_KOMPONEN_MASTER.map(master => {
    const match = inItems.find(it => { const i = isObj(it) ? it : {}; return str(i.kode).padStart(2, '0') === master.kode })
    const m = isObj(match) ? match : {}
    const hasOp = Number.isFinite(Number(m.operasi)); const hasMod = Number.isFinite(Number(m.modal))
    return { kode: master.kode, uraian: master.uraian, operasi: hasOp ? nonNeg(m.operasi) : (inItems.length ? 0 : master.defaultOp), modal: hasMod ? nonNeg(m.modal) : (inItems.length ? 0 : master.defaultMod), rincian: (typeof m.rincian === 'string' && m.rincian.trim()) ? m.rincian : master.rincian }
  })
  return {
    tahun: str(o.tahun) || defTahun,
    pagu: nonNeg(o.pagu),
    viewMode: o.viewMode === 'bku' ? 'bku' : 'rkas',
    sourceLabel: str(o.sourceLabel), kotaTtd: str(o.kotaTtd), tglDok: str(o.tglDok),
    tglVerif: str(o.tglVerif), pengawasNama: str(o.pengawasNama), pengawasNip: str(o.pengawasNip),
    items,
  }
}

export function sanitizeEvidence(e: unknown): Evidence | null {
  const o = isObj(e) ? e : null
  if (!o || !str(o.id)) return null
  const kind = str(o.kind)
  const status = str(o.status)
  return {
    ...o,
    id: str(o.id),
    kind: (['kwitansi', 'nota', 'sp', 'bast', 'shp', 'foto', 'scan', 'berita_acara', 'surat', 'kelengkapan', 'lainnya'].includes(kind) ? kind : 'lainnya') as Evidence['kind'],
    title: str(o.title), noBukti: str(o.noBukti) || undefined, tanggal: str(o.tanggal) || undefined,
    jumlah: o.jumlah === undefined ? undefined : int(o.jumlah),
    source: str(o.source) as Evidence['source'], storage: (['digital', 'fisik', 'arsip_digital', 'arsip_fisik'].includes(str(o.storage)) ? str(o.storage) : 'digital') as Evidence['storage'],
    digitalRef: str(o.digitalRef) || undefined,
    status: (['ada', 'tidak_ada', 'rusak', 'arsip', 'perlu_verifikasi'].includes(status) ? status : 'perlu_verifikasi') as Evidence['status'],
    createdAt: str(o.createdAt) || new Date().toISOString(), updatedAt: str(o.updatedAt) || new Date().toISOString(),
  }
}

export function sanitizeCustomRule(r: unknown): CustomArkasRule | null {
  const o = isObj(r) ? r : null
  if (!o || !str(o.kategori)) return null
  return { ...o, kategori: str(o.kategori) }
}

export function sanitizeState(parsed: unknown): AsikAppStateV1 {
  const def = getDefaultState()
  const p = isObj(parsed) ? parsed : {}
  // satu vault / ciphertext → default (vault menangani; tidak bocor)
  if (p.__encrypted === true) return def

  const drafts = arr(p.drafts).map(sanitizeDraft)
  let runSaldo = 0
  const bkuLedger = arr(p.bkuLedger).map((r, idx) => { const row = sanitizeLedgerRow(r, idx, runSaldo); runSaldo = row.saldo; return row })
    .map((r, idx) => ({ ...r, no: idx + 1 }))

  const paperSize = (PAPER_SIZES as readonly string[]).includes(str(p.paperSize)) ? (str(p.paperSize) as PaperSize) : def.paperSize
  const school = { ...def.school, ...(isObj(p.school) ? p.school : {}) }
  const defTahun = str(school.tahun) || '2026'

  const fiscalIn = isObj(p.fiscalWorkspaces) ? p.fiscalWorkspaces : {}
  const fiscalWorkspaces: Record<string, FiscalWorkspace> = {}
  for (const [year, ws] of Object.entries(fiscalIn)) {
    const w = isObj(ws) ? ws : {}
    fiscalWorkspaces[year] = { ...(w as object), year: str(w.year) || year } as FiscalWorkspace
  }

  return {
    ...def,
    ...p,
    schema: ASIK_SCHEMA, version: ASIK_VERSION, app: ASIK_APP,
    updatedAt: str(p.updatedAt) || new Date().toISOString(),
    paperSize,
    activeMonth: p.activeMonth === 'all' ? 'all' : (getMonthKeyFromIso(str(p.activeMonth)) || (str(p.activeMonth) || 'all')),
    school,
    employees: arr(p.employees) as AsikAppStateV1['employees'],
    vendors: arr(p.vendors) as AsikAppStateV1['vendors'],
    pejabat: arr(p.pejabat),
    drafts, bkuLedger,
    transactions: arr(p.transactions).map(sanitizeTransaction),
    meetings: arr(p.meetings),
    honorPeriods: arr(p.honorPeriods).map(x => sanitizeHonorPeriod(x)),
    tukangPeriods: arr(p.tukangPeriods).map(x => sanitizeHonorPeriod(x)),
    ekskulPeriods: arr(p.ekskulPeriods).map(x => sanitizeHonorPeriod(x)),
    kuotaPeriods: arr(p.kuotaPeriods).map(x => sanitizeHonorPeriod(x)),
    transporItems: arr(p.transporItems).map(sanitizeTranspor),
    rkas12: sanitizeRkas12(p.rkas12, defTahun),
    pajakItems: arr(p.pajakItems).map((x, i) => sanitizePajakItem(x, i)).filter(Boolean) as unknown[],
    customArkasRules: arr(p.customArkasRules).map(sanitizeCustomRule).filter((x): x is CustomArkasRule => !!x),
    fiscalWorkspaces,
    evidence: arr(p.evidence).map(sanitizeEvidence).filter((x): x is Evidence => !!x),
    evidenceLinks: arr(p.evidenceLinks) as EvidenceLink[],
    evidenceArchive: arr(p.evidenceArchive) as EvidenceArchive[],
    audit: arr(p.audit) as AuditEvent[],
  }
}
