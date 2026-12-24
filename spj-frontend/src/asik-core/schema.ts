// ASIK — Administrasi Bukti Fisik
// Kontrak data tunggal berversi: AsikAppState v1
// Fase 0: tipe + konstanta. Tidak mengubah kode aplikasi. Read-only scaffolding.
// Sumber bentuk: administrasi-spj-bos (spj_*) + spjjf (spj_bos_terpadu_v3) + backup v4 + kontrak ASIK.

export const ASIK_SCHEMA = 'asik.appstate' as const
export const ASIK_APP = 'ASIK' as const
export const ASIK_VERSION = 1 as const

// Kunci penyimpanan (backward-compat; tidak membuang data lama)
export const STORAGE_KEY = 'spj_bos_terpadu_v3' // spjjf
export const ASIK_STORAGE_KEY = 'asik_appstate_v1' // target ASIK
export const SPJ_PREFIX = 'spj_' // administrasi-spj-bos
export const SEC_META_KEY = 'spj_bos_terpadu_sec_v1'
export const AI_CONFIG_KEY = 'spj_bos_terpadu_ai_cfg_v1'

export const PAPER_SIZES = ['F4', 'A4', 'Legal', 'Letter'] as const
export type PaperSize = (typeof PAPER_SIZES)[number]

export const BKU_KATEGORI = ['spj', 'konsumsi', 'tukang', 'ekskul', 'honor', 'kuota', 'transpor'] as const
export type BkuKategori = (typeof BKU_KATEGORI)[number]

export const BKU_JENIS = [
  'Belanja Barang',
  'Belanja Jasa',
  'Belanja Modal',
  'Belanja Pemeliharaan',
  'Perjalanan Dinas',
  'Honor Pembina Ekskul',
] as const
export type BkuJenis = (typeof BKU_JENIS)[number]

export const BKU_ROW_TYPE = [
  'belanja',
  'lainnya',
  'saldo_awal',
  'terima_dana',
  'mutasi_kas',
  'bunga_bank',
  'pajak',
] as const
export type BkuRowType = (typeof BKU_ROW_TYPE)[number]

export type MonthKey = string // YYYY-MM
export type ISO = string
export type Cents = number // integer rupiah (Math.round)

export interface School {
  instansi?: string
  sekolah?: string
  npsn?: string
  npwp?: string
  alamat?: string
  alamatSurat?: string
  telp?: string
  kecamatan?: string
  kota?: string
  tahun?: string
  sumberDana?: string
  kepsekNama?: string
  kepsekNip?: string
  bendaharaNama?: string
  bendaharaNip?: string
  bendaharaId?: string
  logoKiri?: string
  logoKanan?: string
  logoOffset?: number
  [k: string]: unknown
}

export interface Employee {
  id: string
  nama?: string
  nip?: string
  jabatan?: string
  golongan?: string
  hadir?: boolean
  [k: string]: unknown
}

export interface Vendor {
  id: string
  nama?: string
  pimpinan?: string
  jabatan?: string
  alamat?: string
  alamatSurat?: string
  telp?: string
  npwp?: string
  [k: string]: unknown
}

export interface BkuDraft {
  id: string
  tanggal: ISO
  bulanKey: MonthKey
  program: string
  rekening: string
  noBukti: string
  uraian: string
  kategori: BkuKategori
  jenis: BkuJenis | string
  jumlah: Cents
  [k: string]: unknown
}

export interface BkuLedgerRow {
  id: string
  draftId?: string
  no: number
  tanggal: ISO
  bulanKey: MonthKey
  program: string
  rekening: string
  noBukti: string
  uraian: string
  penerimaan: Cents
  pengeluaran: Cents
  saldo: Cents
  rowType: BkuRowType
  kategori?: BkuKategori | string
  jenis?: string
  [k: string]: unknown
}

export interface TxItem { nama: string; vol: number; satuan: string; harga: Cents }
export interface Transaction {
  id: string
  bulanKey: MonthKey
  jenis?: string
  noBukti?: string
  program?: string
  tanggal?: ISO
  sumberDana?: string
  tahapLabel?: string
  rekening?: string
  vendorId?: string
  uraian?: string
  noUrut?: string
  kodeKategori?: string
  kodeTahap?: 'BOS-I' | 'BOS-II' | string
  tglPesanan?: ISO
  noPesanan?: string
  tglBast?: ISO
  noBast?: string
  noShp?: string
  tglKwitansi?: ISO
  noKwitansi?: string
  biayaKirim?: Cents
  cetakLampiranGambar?: boolean
  photoLayout?: '1' | '2' | '4' | string
  photos?: unknown[]
  items?: TxItem[]
  taxes?: unknown[]
  [k: string]: unknown
}

export interface Meeting { id: string; bulanKey?: MonthKey; nomorBnu?: string; tanggal?: ISO; nominal?: Cents; [k: string]: unknown }
export interface HonorRecipient { id: string; aktif?: boolean; nama?: string; nuptk?: string; jabatan?: string; volume?: number; satuan?: string; tarif?: Cents; pphPersen?: number; [k: string]: unknown }
export interface HonorPeriod { id: string; bulanKey?: MonthKey; nomorBnu?: string; kodeRekening?: string; bulanTahun?: string; tanggal?: ISO; tanggalLunas?: ISO; uraian?: string; recipients?: HonorRecipient[]; [k: string]: unknown }
export interface TransporItem { id: string; bulanKey?: MonthKey; nomorBnu?: string; nomorSpt?: string; nomorSppd?: string; kodeRekening?: string; participants?: unknown[]; [k: string]: unknown }

export interface Rkas12Item { kode: string; uraian: string; operasi: Cents; modal: Cents; rincian?: string }
export interface Rkas12 { tahun: string; pagu: Cents; viewMode: 'rkas' | 'bku'; sourceLabel?: string; kotaTtd?: string; tglDok?: string; tglVerif?: string; pengawasNama?: string; pengawasNip?: string; items: Rkas12Item[] }

export interface CustomArkasRule { id?: string; rekening?: string; program?: string; keyword?: string; kategori: BkuKategori | string; customLabel?: string; note?: string; [k: string]: unknown }

export interface FiscalWorkspace {
  year: string
  title?: string
  statusBadge?: string
  subtitle?: string
  activeMonth?: 'all' | MonthKey
  drafts: BkuDraft[]
  bkuLedger: BkuLedgerRow[]
  transactions: Transaction[]
  meetings: Meeting[]
  honorPeriods: HonorPeriod[]
  tukangPeriods: HonorPeriod[]
  ekskulPeriods: HonorPeriod[]
  kuotaPeriods: HonorPeriod[]
  transporItems: TransporItem[]
  rkas12: Rkas12
  [k: string]: unknown
}

// ---- BUKTI FISIK (modul inti ASIK) ----
export const EVIDENCE_KIND = ['kwitansi', 'nota', 'sp', 'bast', 'shp', 'foto', 'scan', 'berita_acara', 'surat', 'kelengkapan', 'lainnya'] as const
export type EvidenceKind = (typeof EVIDENCE_KIND)[number]
export const EVIDENCE_STATUS = ['ada', 'tidak_ada', 'rusak', 'arsip', 'perlu_verifikasi'] as const
export type EvidenceStatus = (typeof EVIDENCE_STATUS)[number]
export type EvidenceStorage = 'digital' | 'fisik' | 'arsip_digital' | 'arsip_fisik'
export type EvidenceSource = 'manual' | 'bku' | 'lpj' | 'spj' | 'scan' | 'upload'

export interface Evidence {
  id: string
  kind: EvidenceKind
  title: string
  noBukti?: string
  tanggal?: ISO
  jumlah?: Cents
  source?: EvidenceSource
  storage: EvidenceStorage
  digitalRef?: string
  fiscalRef?: { noBukti?: string; bulanKey?: MonthKey; rekening?: string; transactionId?: string }
  status: EvidenceStatus
  retentionUntil?: ISO
  verifiedBy?: string
  verifiedAt?: ISO
  note?: string
  createdAt: ISO
  updatedAt: ISO
}

export type EvidenceTargetType = 'transaction' | 'draft' | 'meeting' | 'period' | 'transpor' | 'lpj' | 'doc' | 'pajak'
export interface EvidenceLink { id: string; evidenceId: string; targetType: EvidenceTargetType; targetId: string; role?: string }
export interface EvidenceArchive { id: string; label: string; physicalLocation?: string; kodeArsip?: string; retentionYears?: number; note?: string }

export type AuditAction = 'create' | 'update' | 'delete' | 'import' | 'export' | 'sync' | 'verify' | 'archive' | 'print' | 'migrate'
export interface AuditEvent { id: string; at: ISO; action: AuditAction; entity?: string; entityId?: string; actor?: string; summary?: string; meta?: Record<string, unknown> }

export interface UiPrefs {
  paperSize?: PaperSize
  activeMonth?: 'all' | MonthKey
  activeSpjSheet?: string
  activeKonsumsiSheet?: string
  activeHonorMode?: string
  activeHonorSheet?: string
  activeTransporSheet?: string
  activeTxIndex?: number
  activeMeetingIndex?: number
  layout?: unknown
  pengaturan?: unknown
  [k: string]: unknown
}

export interface AsikAppStateV1 {
  schema: typeof ASIK_SCHEMA
  version: typeof ASIK_VERSION
  app: typeof ASIK_APP
  updatedAt: ISO
  _diskSavedAt?: number
  migratedFrom?: string[]
  ui?: UiPrefs
  paperSize: PaperSize
  activeMonth: 'all' | MonthKey
  school: School
  employees: Employee[]
  vendors: Vendor[]
  pejabat: unknown[]
  drafts: BkuDraft[]
  bkuLedger: BkuLedgerRow[]
  transactions: Transaction[]
  meetings: Meeting[]
  honorPeriods: HonorPeriod[]
  tukangPeriods: HonorPeriod[]
  ekskulPeriods: HonorPeriod[]
  kuotaPeriods: HonorPeriod[]
  transporItems: TransporItem[]
  transporConfig?: unknown
  rkas12: Rkas12
  pajakItems: unknown[]
  pajakConfig?: unknown
  customArkasRules: CustomArkasRule[]
  fiscalWorkspaces: Record<string, FiscalWorkspace>
  lpj?: unknown // my-app LPJ state (spj_dokumen_lpj, kelengkapan, nomorSurat, realisasi, templateSurat…)
  evidence: Evidence[]
  evidenceLinks: EvidenceLink[]
  evidenceArchive: EvidenceArchive[]
  audit: AuditEvent[]
  notes?: unknown[]
  ai?: { mode?: string; provider?: string; keyServerSide?: boolean } // kunci AI TIDAK disimpan di sini
  [k: string]: unknown
}
