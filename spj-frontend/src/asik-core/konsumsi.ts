// ASIK — PRIORITAS 3: Konsumsi/Rapat + paket cetak (port spjjf; PURE). `inferSmartKonsumsiFromNominal` (meetings.ts).
import { type Meeting } from './schema'
import { inferSmartKonsumsiFromNominal, type SmartKonsumsi } from './meetings'

export { inferSmartKonsumsiFromNominal }
export type { SmartKonsumsi }

// `activeKonsumsiSheet`
export const KONSUMSI_SHEETS = ['master', 'hadir', 'konsumsi', 'resume', 'foto'] as const
// `printMode`
export type KonsumsiPrintMode = 'pisah' | 'gabung'
// paket cetak konsumsi (mirror spjjf konsumsi-docs)
export const PAKET_KONSUMSI_DOCS = ['penerima', 'hadir', 'resume', 'dokumentasi'] as const

// `pairGroupId`, `cetakResume`, `cetakDaftarHadir`, `notulis`, `ketTamu/namaTamu`, `nominal`; nominal reconcile.
export interface KonsumsiPaket {
  sheets: readonly string[]
  printMode: KonsumsiPrintMode
  nominal: number
  smart: SmartKonsumsi
  cetakResume: boolean
  cetakDaftarHadir: boolean
  notulisId?: string
  pairGroupId?: string
  resume?: string
}

export function buildKonsumsiPaket(m: Meeting, empCount = 10, printMode: KonsumsiPrintMode = 'pisah', sheets: readonly string[] = KONSUMSI_SHEETS): KonsumsiPaket {
  const nominal = Math.max(0, Math.round(Number((m as any).nominal) || 0))
  const smart = inferSmartKonsumsiFromNominal(nominal, String((m as any).agenda ?? ''), String((m as any).kodeKegiatan ?? ''), empCount, String((m as any).program ?? ''))
  return {
    sheets, printMode, nominal, smart,
    cetakResume: (m as any).cetakResume !== false, cetakDaftarHadir: (m as any).cetakDaftarHadir !== false,
    notulisId: (m as any).notulisId, pairGroupId: (m as any).pairGroupId, resume: (m as any).resume,
  }
}

// CATATAN AI notulen: `spjjf konsumsi-ai-excel` + my-app `aiHelper` + kunci AI server-only (asik-core/ai.ts); AI tetap; TIDAK di-port engine AI di sini.
