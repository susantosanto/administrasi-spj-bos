// ASIK — PRIORITAS 7: Pendukung Pajak (port spjjf `mod-pendukung`; PURE). `PajakItem`/`autoSyncPajakFromBku`/`sync*` (pajak.ts/sync.ts); `auditBnu` (bukti-fisik.ts).
import { type PajakItem } from './pajak'

export const PENDUKUNG_TABS = ['pajak', 'realisasi', 'buku', 'audit'] as const // `pendukung-tab-*`
export const PAJAK_SHEETS = ['pajak'] as const
export const PAKET_PENDUKUNG = ['rekap_pajak', 'buku_pembantu', 'ba_kas', 'audit_bnu'] as const
export const PAJAK_CONFIG_DEFAULTS = { periodeFilter: 'all', modeRincian: 'per_item', tampilBulanKosong: true, kotaTtd: 'BANDUNG BARAT', tanggalTtd: '' } as const

// rekap pajak per (bulanKey × jenisPajak): nominal + NTPN + billing + tanggalBayar
export interface RekapPajakRow { bulanKey: string; noBukti: string; jenisPajak: string; nominalPajak: number; nilaiBelanja: number; ntpn: string; kodeBilling: string; tanggalBayar: string }
export function buildRekapPajakRows(pajakItems: PajakItem[], periodeFilter: string = 'all'): RekapPajakRow[] {
  return (pajakItems ?? [])
    .filter(p => periodeFilter === 'all' || p.bulanKey === periodeFilter)
    .map(p => ({ bulanKey: p.bulanKey, noBukti: p.noBukti || '-', jenisPajak: p.jenisPajak || 'pph23', nominalPajak: Math.round(Number(p.nominalPajak) || 0), nilaiBelanja: Math.round(Number(p.nilaiBelanja) || 0), ntpn: p.ntpn || '', kodeBilling: p.kodeBilling || '', tanggalBayar: p.tanggalBayar || '' }))
}
export function rekapPajakTotals(rows: RekapPajakRow[]): { nominalPajak: number; nilaiBelanja: number } { return { nominalPajak: rows.reduce((s, r) => s + r.nominalPajak, 0), nilaiBelanja: rows.reduce((s, r) => s + r.nilaiBelanja, 0) } }
