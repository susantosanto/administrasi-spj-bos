// ASIK — PRIORITAS 4: Honor, Tukang, Ekskul & Kuota (port spjjf; PURE). `calcHonorRecipient`/`getActiveHonorTotals`/`syncHonorTaxesToPajakRekap` (sync.ts).
import { type HonorPeriod, type HonorRecipient } from './schema'
import { calcHonorRecipient, getActiveHonorTotals } from './sync'

export { calcHonorRecipient, getActiveHonorTotals }

export const HONOR_MODES = ['guru', 'tukang', 'ekskul', 'kuota'] as const   // `activeHonorMode`
export const HONOR_SHEETS = ['master', 'daftar', 'kwitansi', 'jadwal', 'foto', 'rekap'] as const // `activeHonorSheet`
export const PAKET_HONOR_DOCS = ['daftar', 'kwitansi', 'rekap', 'jadwal', 'foto'] as const

// kodeRekening defaults `spjjf`: honor `5.1.02.02.01.0013`, tukang `5.1.02.02.01.0016`, ekskul `5.1.02.02.01.0029`, kuota `5.1.02.02.01.0063`
export const HONOR_KODE_REKENING = { honor: '5.1.02.02.01.0013', tukang: '5.1.02.02.01.0016', ekskul: '5.1.02.02.01.0029', kuota: '5.1.02.02.01.0063' } as const

export function totalsForPeriod(per: HonorPeriod): { count: number; bruto: number; pajak: number; netto: number } {
  return getActiveHonorTotals((per.recipients ?? []) as HonorRecipient[], [])
}

export interface HonorPaket {
  mode: string; sheets: readonly string[]; docs: readonly string[]; totals: { count: number; bruto: number; pajak: number; netto: number }
  recipients: HonorRecipient[]; nomorBnu?: string; kodeRekening?: string; uraian?: string; // ekskul schedules/photos dilewati di sini
  schedules?: unknown[]; photos?: unknown[]
}

export function buildHonorPaket(per: HonorPeriod, mode: string = 'guru', sheets: readonly string[] = HONOR_SHEETS): HonorPaket {
  const totals = totalsForPeriod(per); const recipients = ((per.recipients ?? []) as HonorRecipient[]).filter(r => r.aktif !== false)
  return {
    mode, sheets, docs: PAKET_HONOR_DOCS, totals, recipients,
    nomorBnu: per.nomorBnu, kodeRekening: per.kodeRekening, uraian: per.uraian,
    schedules: (per as any).schedules, photos: (per as any).photos,
  }
}
