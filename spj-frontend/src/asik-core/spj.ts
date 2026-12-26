// ASIK — PRIORITAS 2: SPJ barang/jasa + paket cetak (port spjjf `buildAutoSpjNarrative`, `getBosTahapFromIso`, `toRomanMonth`, `calcTxTotals`, `paket_lengkap`; PURE)
import { type Transaction, type School, type Employee } from './schema'
import { getArkasRekeningName } from './arkas'
import { calcTxTotals } from './sync'

export { calcTxTotals }

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
function parseLocal(iso?: string): Date | null { const s = String(iso ?? '').trim(); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null }

export function toRomanMonth(iso?: string): string { const d = parseLocal(iso); return d ? (ROMAWI[d.getMonth()] || 'I') : 'I' }

export interface BosTahap { kode: 'BOS-I' | 'BOS-II'; label: string }
export function getBosTahapFromIso(iso?: string): BosTahap {
  const d = parseLocal(iso); const m = d ? d.getMonth() + 1 : 1
  return m <= 6 ? { kode: 'BOS-I', label: 'I (bulan Januari s.d Juni)' } : { kode: 'BOS-II', label: 'II (bulan Juli s.d Desember)' }
}

// `spjjf buildAutoSpjNarrative`
export function buildAutoSpjNarrative(tx: Transaction, school?: School): string {
  const rekName = getArkasRekeningName(tx.rekening ?? '') || tx.jenis || 'Belanja Operasional'
  const keg = String(tx.uraian ?? '').trim() || '-'
  const sd = String(tx.sumberDana ?? school?.sumberDana ?? 'Bantuan Operasional Sekolah (BOS)').trim()
  const info = getBosTahapFromIso(tx.tglKwitansi || tx.tanggal)
  const tahap = String(tx.tahapLabel || info.label).trim()
  const yr = String(tx.tglKwitansi || tx.tanggal || school?.tahun || '2026').slice(0, 4)
  return `${rekName}, ${keg}, penyedia dana ${sd} tahap ${tahap} tahun ${yr}, sesuai nota terlampir`
}

// ---- Paket cetak tunggal `paket_lengkap` (mirror spjjf) ----
export const PAKET_LENGKAP_DOCS = ['sp', 'bast', 'shp', 'gambar', 'nota', 'kwitansi'] as const
export type PaketLengkapDoc = (typeof PAKET_LENGKAP_DOCS)[number]

// `activeSpjSheet` spjjf
export const SPJ_SHEETS = ['utama', 'kuitansi', 'nota', 'bast', 'shp', 'gambar', 'sp', 'modela2'] as const

export interface SpjPaketLengkap {
  paket: 'paket_lengkap'
  totals: { bruto: number; pajak: number; netto: number }
  terbilangJumlah: number
  nomorSurat: { noPesanan?: string; noBast?: string; noShp?: string; noKwitansi?: string }
  docs: PaketLengkapDoc[]
  uraian: string
  vendorId?: string
}

export function buildSpjPaketLengkap(tx: Transaction, school?: School): SpjPaketLengkap {
  const totals = calcTxTotals(tx)
  return {
    paket: 'paket_lengkap',
    totals, terbilangJumlah: totals.bruto,
    nomorSurat: { noPesanan: tx.noPesanan, noBast: tx.noBast, noShp: tx.noShp, noKwitansi: tx.noKwitansi },
    docs: [...PAKET_LENGKAP_DOCS],
    uraian: buildAutoSpjNarrative(tx, school),
    vendorId: tx.vendorId,
  }
}
