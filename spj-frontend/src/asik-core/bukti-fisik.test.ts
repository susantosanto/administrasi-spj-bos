import { describe, it, expect } from 'vitest'
import {
  DOKUMEN_KELENGKAPAN, KELENGKAPAN_KATEGORI, REQUIRED_KELENGKAPAN_KODE,
  kelengkapanReport, makeArchive, retentionStatus, laporanBuktiKurang,
  auditBnu, appendAudit, auditFor, setEvidenceStatus, makeEvidence, linkEvidence,
  type AsikAppStateV1, type Evidence,
} from './index'

describe('Fase 3 Bukti Fisik', () => {
  it('Dokumen Kelengkapan 12 / 5 kategori', () => {
    expect(DOKUMEN_KELENGKAPAN.length).toBe(12); expect(KELENGKAPAN_KATEGORI.length).toBe(5)
    expect(DOKUMEN_KELENGKAPAN.map(d => d.nama)).toEqual(expect.arrayContaining(['SIPLAH','Register KAS','BAP KAS','Papan BOS','Kritik & Saran','Pengaduan','Cover LPJ','Sekat Cover','Realisasi Dana','Instrumen BOS','Daftar Hadir','Surat Undangan']))
    expect(REQUIRED_KELENGKAPAN_KODE).toEqual(expect.arrayContaining(['siplah','register_kas','bap_kas','papan_bos','cover_lpj','sekat_cover','realisasi_dana','instrumen_bos']))
  })
  it('kelengkapanReport', () => {
    const ev = [makeEvidence({ id: 'e', kind: 'kwitansi', title: 'k', status: 'ada' })]
    const r = kelengkapanReport({ requiredKinds: ['kwitansi','bast'], evidence: ev, kelengkapanKodes: ['siplah'], requiredKelengkapan: ['siplah','register_kas'] })
    expect(r.lengkap).toBe(false); expect(r.kurang).toEqual(expect.arrayContaining(['bast','register_kas'])); expect(r.items.length).toBe(12)
  })
  it('arsip + retention', () => {
    const a = makeArchive({ label: 'Lemari A1', kodeArsip: 'A1', physicalLocation: 'Ruang TU' })
    expect(a.id).toBeTruthy(); expect(a.label).toBe('Lemari A1')
    expect(retentionStatus(makeEvidence({ kind: 'scan', title: 'x', retentionUntil: '2000-01-01' }))).toBe('retention_due')
    expect(retentionStatus(makeEvidence({ kind: 'scan', title: 'x', retentionUntil: '2999-01-01' }))).toBe('retained')
    expect(retentionStatus(makeEvidence({ kind: 'scan', title: 'x' }))).toBe('no_retention')
  })
  it('laporan bukti kurang', () => {
    const evs: Evidence[] = [makeEvidence({ kind: 'nota', title: 'n', status: 'tidak_ada' }), makeEvidence({ kind: 'kwitansi', title: 'k', status: 'rusak' }), makeEvidence({ kind: 'foto', title: 'f', status: 'ada' })]
    const r = laporanBuktiKurang(evs, ['bast'])
    expect(r.tidakAda.length).toBe(1); expect(r.rusak.length).toBe(1); expect(r.missing.length).toBe(2); expect(r.kelengkapanKurang).toEqual(['bast'])
  })
  it('auditBnu nyasar/dobel/nominal/kurang_bukti', () => {
    const base = {
      drafts: [{ id:'d1', tanggal:'2026-08-24', bulanKey:'2026-08', program:'', rekening:'5.1.02.01.01.0001', noBukti:'BNU1', uraian:'x', kategori:'spj', jenis:'Belanja Barang', jumlah:100 }],
      bkuLedger: [], meetings: [], transporItems: [], honorPeriods: [], tukangPeriods: [], ekskulPeriods: [], kuotaPeriods: [], evidence: [], evidenceLinks: [],
      transactions: [{ id:'tx1', noBukti:'BNU1', bulanKey:'2026-08', tanggal:'2026-08-24', kategori:'spj', items:[{nama:'x',vol:1,satuan:'p',harga:999}] }],
    } as unknown as AsikAppStateV1
    const issues = auditBnu(base)
    const types = issues.map(i => i.type)
    expect(types).toContain('nominal_mismatch'); expect(types).toContain('kurang_bukti')
    // dengan bukti tertaut + nominal benar → bersih
    const ok = auditBnu({ ...base, transactions: [{ id:'tx1', noBukti:'BNU1', bulanKey:'2026-08', tanggal:'2026-08-24', kategori:'spj', items:[{nama:'x',vol:1,satuan:'p',harga:100}] }], evidenceLinks: [linkEvidence('e','transaction','tx1')] } as any)
    expect(ok.filter(i => i.type === 'nominal_mismatch' || i.type === 'kurang_bukti').length).toBe(0)
    // BNU nyasar
    const ny = auditBnu({ ...base, transactions: [{ id:'tx9', noBukti:'BNU9', bulanKey:'2026-08', tanggal:'2026-08-24', items:[] }] } as any)
    expect(ny.some(i => i.type === 'nyasar')).toBe(true)
  })
  it('audit trail append + query', () => {
    let log = appendAudit([], { action:'create', entity:'evidence', entityId:'e1', actor:'bendahara' })
    log = appendAudit(log, { action:'verify', entity:'evidence', entityId:'e1', actor:'kepsek' })
    expect(log.length).toBe(2); expect(auditFor(log, 'evidence', 'e1').length).toBe(2); expect(log[0].id).toBeTruthy(); expect(log[0].at).toBeTruthy()
  })
  it('setEvidenceStatus', () => {
    const ev = makeEvidence({ id:'e1', kind:'kwitansi', title:'k' })
    const next = setEvidenceStatus([ev], 'e1', 'ada', 'operator')
    expect(next[0].status).toBe('ada'); expect(next[0].verifiedBy).toBe('operator')
  })
})
