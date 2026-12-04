// ASIK — PRIORITAS 5: Transpor & SPPD (port spjjf; PURE). `toRomanMonth`/`getBosTahapFromIso` (spj.ts), `syncPajakRekapToTransactions` (sync.ts).
import { type TransporItem } from './schema'

export const TRANSPOR_SHEETS = ['master', 'bukti', 'kwitansi', 'spt', 'sppd', 'visum'] as const // `activeTransporSheet`
export const PAKET_TRANSPOR = ['bukti', 'kwitansi', 'spt', 'sppd', 'visum'] as const
export const TRANSPOR_KODE_REKENING = '5.1.02.04.01.0003'
export interface TransporConfig { tarifDefault: number; kodeSuratPrefix: string; kodeSekolahSurat: string }
export const DEFAULT_TRANSPOR_CONFIG: TransporConfig = { tarifDefault: 75000, kodeSuratPrefix: '400.2.3.2', kodeSekolahSurat: 'sd-133' }

export function transporTotal(tr: TransporItem): number { return (tr.participants ?? []).reduce((s: number, p: any) => s + ((Number(p.volume) || 1) * (Number(p.tarif) || 0)), 0) }

export interface TransporPaket { sheets: readonly string[]; docs: readonly string[]; totalNominal: number; nomorSpt?: string; nomorSppd?: string; participants: unknown[]; config: TransporConfig; kodeRekening?: string }
export function buildTransporPaket(tr: TransporItem, config: Partial<TransporConfig> = {}, sheets: readonly string[] = TRANSPOR_SHEETS): TransporPaket {
  return { sheets, docs: PAKET_TRANSPOR, totalNominal: transporTotal(tr), nomorSpt: tr.nomorSpt, nomorSppd: tr.nomorSppd, participants: tr.participants ?? [], config: { ...DEFAULT_TRANSPOR_CONFIG, ...config }, kodeRekening: tr.kodeRekening }
}
