import { describe, it, expect } from 'vitest'
import {
  PAPER_DIMENSIONS, DOC_CATALOG, LPJ_TEMPLATE_IDS, SPJ_DOC_TYPES,
  buildKopHtml, getKepalaSekolahForPrint, getBendaharaForPrint, getNotulisForPrint,
  buildDocumentPackage, terbilangRp, esc, makeEvidence, linkEvidence, type School,
} from './index'

const school: School = {
  instansi: 'PEMERINTAH KABUPATEN X\nDINAS PENDIDIKAN', sekolah: 'SD NEGERI CONTOH', alamat: 'Jl. Contoh No. 1',
  kepsekNama: 'A. KEPSEK', kepsekNip: '197001012000011001', bendaharaNama: 'B. BEND', bendaharaNip: '198001012000012002',
}

describe('Fase 2 paket dokumen', () => {
  it('PAPER_DIMENSIONS F4/A4/Legal/Letter', () => {
    expect(PAPER_DIMENSIONS.F4.portrait).toBe('215mm 330mm'); expect(PAPER_DIMENSIONS.A4.landscape).toBe('297mm 210mm')
    expect(Object.keys(PAPER_DIMENSIONS)).toEqual(['F4', 'A4', 'Legal', 'Letter'])
  })
  it('katalog stabil: 18 LPJ + paket SPJ', () => {
    expect(LPJ_TEMPLATE_IDS.length).toBe(18); expect(LPJ_TEMPLATE_IDS).toContain('sppd'); expect(LPJ_TEMPLATE_IDS).toContain('bku')
    expect(SPJ_DOC_TYPES).toContain('kwitansi'); expect(SPJ_DOC_TYPES).toContain('paket_lengkap'); expect(SPJ_DOC_TYPES).toContain('sppd'); expect(SPJ_DOC_TYPES).toContain('rekap_pajak')
    expect(DOC_CATALOG.app).toBe('ASIK')
  })
  it('esc', () => { expect(esc('<a href="x">&')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;') })
  it('buildKopHtml snapshot', () => { expect(buildKopHtml(school)).toMatchSnapshot() })
  it('penandatangan', () => {
    const ks = getKepalaSekolahForPrint(school, []); const b = getBendaharaForPrint(school, [])
    expect(ks.nama).toBe('A. KEPSEK'); expect(b.nama).toBe('B. BEND'); expect(b.nip).toBe('198001012000012002')
    expect(getNotulisForPrint({ notulisId: 'e1' }, [{ id: 'e1', nama: 'Notulis', nip: '-' }], b).nama).toBe('Notulis')
  })
  it('buildDocumentPackage + terbilang + bukti fisik snapshot', () => {
    const ev = makeEvidence({ id: 'ev1', kind: 'kwitansi', title: 'Kwitansi BNU1', status: 'ada', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' })
    const lnk = linkEvidence('ev1', 'transaction', 'tx-1')
    const pkg = buildDocumentPackage({
      docType: 'kwitansi', title: 'KUITANSI', school, paperSize: 'F4', jumlah: 1000000, items: [{ nama: 'x', vol: 1, satuan: 'paket', harga: 1000000 }],
      evidence: [ev], evidenceLinks: [lnk], targetType: 'transaction', targetId: 'tx-1', requiredKinds: ['kwitansi', 'bast'], nomorSurat: '400/1',
    })
    expect(pkg.app).toBe('ASIK'); expect(pkg.version).toBe(1); expect(pkg.terbilang).toBe('Satu Juta Rupiah'); expect(terbilangRp(1000000)).toBe('Satu Juta Rupiah')
    expect(pkg.evidence.length).toBe(1); expect(pkg.kelengkapan?.kurang).toEqual(['bast']); expect(pkg.signers.menyetujui).toBe('Bendahara')
    expect(pkg).toMatchSnapshot()
  })
})
