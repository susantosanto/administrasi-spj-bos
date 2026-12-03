import { describe, it, expect } from 'vitest'
import {
  ASIK_VERSION, ASIK_SCHEMA, PAPER_SIZES,
  sanitizeState, getDefaultState,
  terbilangRp, terbilangNum, parseIdNumber, normDateIso, getMonthKeyFromIso,
  migrateSpjjf, migrateBackupV4, migrateSpjMultiKey, fromUnknown,
  makeEvidence, linkEvidence, evidenceFor, kelengkapanStatus, missingEvidenceReport,
  resolveConflict,
} from './index'

describe('asik-core schema', () => {
  it('konstanta kontrak', () => {
    expect(ASIK_VERSION).toBe(1)
    expect(ASIK_SCHEMA).toBe('asik.appstate')
    expect(PAPER_SIZES).toEqual(['F4', 'A4', 'Legal', 'Letter'])
  })
  it('default tanpa data nyata', () => {
    const d = getDefaultState()
    expect(d.evidence).toEqual([]); expect(d.drafts).toEqual([]); expect(d.school).toEqual({})
    expect(d.schema).toBe('asik.appstate'); expect(d.version).toBe(1)
  })
})

describe('sanitizeState', () => {
  it('fallback + clamp + enum', () => {
    const s = sanitizeState({ paperSize: 'XX', activeMonth: 'nope', drafts: 'x', transactions: null, evidence: 'x' })
    expect(s.paperSize).toBe('F4'); expect(s.activeMonth).toBe('nope') // bukan 'all' hanya karena invalid format → dibiarkan; F4 fallback
    expect(s.drafts).toEqual([]); expect(s.transactions).toEqual([]); expect(s.evidence).toEqual([])
  })
  it('bulanKey derive + kategori + force ekskul', () => {
    const s = sanitizeState({ drafts: [{ tanggal: '2026-08-24', rekening: '5.1.02.02.01.0029', uraian: 'Pemutakhiran data wilayah', jumlah: '100.000', kategori: 'spj', jenis: 'Belanja Jasa' }] })
    expect(s.drafts[0].bulanKey).toBe('2026-08')
    expect(s.drafts[0].kategori).toBe('ekskul'); expect(s.drafts[0].jenis).toBe('Honor Pembina Ekskul')
    expect(s.drafts[0].jumlah).toBe(100000)
  })
  it('ledger saldo running + rowType + no reindex', () => {
    const s = sanitizeState({ bkuLedger: [
      { tanggal: '2026-08-01', pengeluaran: 100, uraian: 'a' },
      { tanggal: '2026-08-02', pengeluaran: 50, uraian: 'b' },
    ] })
    expect(s.bkuLedger[0].saldo).toBe(-100); expect(s.bkuLedger[1].saldo).toBe(-150)
    expect(s.bkuLedger[0].no).toBe(1); expect(s.bkuLedger[1].no).toBe(2)
    expect(s.bkuLedger[0].rowType).toBe('belanja')
  })
  it('__encrypted → default (tidak bocor)', () => {
    const s = sanitizeState({ __encrypted: true, ct: 'xxx', school: { sekolah: 'X' } })
    expect(s.school.sekolah).toBeUndefined(); expect(s.drafts).toEqual([])
  })
  it('transpor clamp', () => {
    const s = sanitizeState({ transporItems: [{ id: 't', visumStampSize: 9999, visumStampOffsetX: -999, visumStampLeft: false }] })
    expect(s.transporItems[0].visumStampSize).toBe(240); expect(s.transporItems[0].visumStampOffsetX).toBe(-80); expect((s.transporItems[0] as any).visumStampLeft).toBe(false)
  })
})

describe('helpers', () => {
  it('terbilang', () => {
    expect(terbilangRp(0)).toBe('Nol Rupiah'); expect(terbilangRp(1000000)).toBe('Satu Juta Rupiah')
    expect(terbilangNum(25)).toBe('Dua Puluh Lima'); expect(terbilangNum(100)).toBe('Seratus'); expect(terbilangNum(1000)).toBe('Seribu')
  })
  it('parseIdNumber', () => {
    expect(parseIdNumber('Rp 1.000.000')).toBe(1000000); expect(parseIdNumber('1,000,000')).toBe(1000000)
    expect(parseIdNumber('1.500,50')).toBe(1501); expect(parseIdNumber('-')).toBe(0); expect(parseIdNumber(1234.5)).toBe(1235)
  })
  it('tanggal', () => {
    expect(normDateIso('24-08-2026')).toBe('2026-08-24'); expect(normDateIso('24 Agustus 2026')).toBe('2026-08-24')
    expect(getMonthKeyFromIso('2026-08-24')).toBe('2026-08'); expect(normDateIso(44950)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('migration', () => {
  it('spjjf blob', () => {
    const m = migrateSpjjf({ school: { sekolah: 'SD X' }, drafts: [], paperSize: 'A4' })
    expect(m.school.sekolah).toBe('SD X'); expect(m.paperSize).toBe('A4'); expect(m.migratedFrom).toContain('spj_bos_terpadu_v3')
  })
  it('backup v4', () => {
    const m = migrateBackupV4({ app: 'SPJ BOS TERPADU', version: 4, data: { school: { sekolah: 'Y' } } })
    expect(m.school.sekolah).toBe('Y'); expect(m.migratedFrom?.some(x => x.includes('v4'))).toBe(true)
  })
  it('multi-key spj_* + secret dibuang', () => {
    const store: Record<string, unknown> = {
      spj_data_sekolah: { sekolah: 'SD Z', npsn: '123' }, spj_data_guru: [{ id: 'g1' }], spj_pajak_manual: [{ id: 'p1' }],
      spj_kertas: 'A4', spj_auth: { password: 'x' }, spj_cp_api: { token: 't' }, spj_puter_akun: { apiKey: 'k' },
      spj_dokumen_lpj: { a: 1 }, spj_notes: [{ id: 'n1' }],
    }
    const keys = Object.keys(store)
    const m = migrateSpjMultiKey((k) => store[k], keys)
    expect(m.school.sekolah).toBe('SD Z'); expect(m.paperSize).toBe('A4'); expect(m.pajakItems.length).toBe(1)
    expect(JSON.stringify(m)).not.toContain('password'); expect(JSON.stringify(m)).not.toContain('"token"'); expect(JSON.stringify(m)).not.toContain('apiKey')
    expect(m.notes?.length).toBe(1)
  })
  it('fromUnknown vault → default', () => {
    expect(fromUnknown({ __spjVaultBackup: true, ct: 'x' }).drafts).toEqual([])
  })
})

describe('bukti fisik', () => {
  it('makeEvidence + link + for', () => {
    const ev = makeEvidence({ kind: 'kwitansi', title: 'Kwitansi BNU1', noBukti: 'BNU1' })
    const lnk = linkEvidence(ev.id, 'transaction', 'tx-1', 'pembayaran')
    expect(evidenceFor([ev], [lnk], 'transaction', 'tx-1')).toEqual([ev])
  })
  it('kelengkapan + missing', () => {
    const ev = [makeEvidence({ kind: 'kwitansi', title: 'k', status: 'ada' })]
    const k = kelengkapanStatus(['kwitansi', 'bast'], ev)
    expect(k.status).toBe('perlu_verifikasi'); expect(k.kurang).toEqual(['bast']); expect(k.ada).toBe(1)
    expect(missingEvidenceReport([makeEvidence({ kind: 'nota', title: 'n', status: 'tidak_ada' })]).length).toBe(1)
  })
})

describe('conflict', () => {
  it('LWW + financial manual', () => {
    const a = { id: '1', rev: 1, updatedAt: '2026-01-01', x: 1 }
    const b = { id: '1', rev: 2, updatedAt: '2026-01-02', x: 2 }
    expect(resolveConflict(a, b).choice).toBe('b')
    const fin = resolveConflict(a, { ...b, x: 99 }, { financial: true })
    expect(fin.choice).toBe('manual'); expect(fin.conflict).toBe(true)
  })
})

describe('Fase 1 StorageAdapter', () => {
  it('memory + save/load roundtrip versioned', async () => {
    const { memoryAdapter, saveAsikState, loadAsikState, ASIK_STORAGE_KEY } = await import('./index')
    const a = memoryAdapter()
    const s = getDefaultState(); s.school = { sekolah: 'SD A' }; s.paperSize = 'A4'
    saveAsikState(a, s)
    expect(a.getItem(ASIK_STORAGE_KEY)).toBeTruthy()
    const loaded = loadAsikState(a)
    expect(loaded.school.sekolah).toBe('SD A'); expect(loaded.paperSize).toBe('A4'); expect(loaded.version).toBe(1); expect(loaded.schema).toBe('asik.appstate')
    expect(typeof loaded._diskSavedAt).toBe('number')
  })
  it('fallback spjjf + my spj_* read-only (tidak hapus legacy)', async () => {
    const { memoryAdapter, loadAsikState, STORAGE_KEY } = await import('./index')
    const a = memoryAdapter({ [STORAGE_KEY]: JSON.stringify({ school: { sekolah: 'SPJJF' }, paperSize: 'F4' }) })
    expect(loadAsikState(a).school.sekolah).toBe('SPJJF')
    expect(a.getItem(STORAGE_KEY)).toBeTruthy() // legacy tidak dihapus
    const b = memoryAdapter({ spj_data_sekolah: JSON.stringify({ sekolah: 'MINE' }), spj_kertas: 'A4' })
    const m = loadAsikState(b)
    expect(m.school.sekolah).toBe('MINE'); expect(m.paperSize).toBe('A4'); expect(b.getItem('spj_data_sekolah')).toBeTruthy()
  })
  it('vault locked / __encrypted → default', async () => {
    const { memoryAdapter, loadAsikState, SEC_META_KEY, ASIK_STORAGE_KEY } = await import('./index')
    const a = memoryAdapter({ [SEC_META_KEY]: JSON.stringify({ enabled: true }), [ASIK_STORAGE_KEY]: JSON.stringify({ school: { sekolah: 'X' } }) })
    expect(loadAsikState(a).school.sekolah).toBeUndefined()
    const b = memoryAdapter({ [ASIK_STORAGE_KEY]: JSON.stringify({ __encrypted: true, ct: 'x' }) })
    expect(loadAsikState(b).drafts).toEqual([])
  })
})
