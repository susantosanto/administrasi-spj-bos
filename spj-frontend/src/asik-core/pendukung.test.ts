import { describe, it, expect } from 'vitest'
import { PENDUKUNG_TABS, PAKET_PENDUKUNG, PAJAK_CONFIG_DEFAULTS, buildRekapPajakRows, rekapPajakTotals, auditBnu, type PajakItem } from './index'

describe('PRIORITAS 7 Pendukung Pajak', () => {
  it('tabs + paket + config', () => { expect(PENDUKUNG_TABS).toEqual(['pajak','realisasi','buku','audit']); expect(PAKET_PENDUKUNG).toContain('audit_bnu'); expect(PAJAK_CONFIG_DEFAULTS.modeRincian).toBe('per_item') })
  it('buildRekapPajakRows + totals', () => {
    const items: PajakItem[] = [{ id:'p', bulanKey:'2026-08', noBukti:'BNU1', jenisPajak:'pph23', nominalPajak:2000, nilaiBelanja:100000, ntpn:'N', kodeBilling:'B', tanggalBayar:'2026-09-01' }]
    const rows = buildRekapPajakRows(items); expect(rows[0].nominalPajak).toBe(2000); expect(rows[0].ntpn).toBe('N'); expect(rekapPajakTotals(rows).nominalPajak).toBe(2000)
  })
  it('auditBnu available (Audit BNU)', () => { expect(typeof auditBnu).toBe('function') })
})
