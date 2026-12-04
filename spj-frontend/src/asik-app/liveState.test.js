// ASIK — liveState: storageHelper my-app → AsikAppState v1 (read-only).
import { describe, it, expect } from 'vitest'
import { buildLiveAsikState, txToLedgerRow, txToDraft, kelengkapanKodesFromStatus, KELENGKAPAN_ID_TO_KODE, TIPE_TO_ROWTYPE } from './liveState'
import { getDefaultState, sanitizeState, REQUIRED_KELENGKAPAN_KODE, autoGroupDraftsToSpj, smartClassifyArkas2027 } from '../asik-core/index'

const mem = (seed = {}) => {
  const m = { ...seed }
  return { get: (k, d = null) => (k in m ? m[k] : d), set: (k, v) => { m[k] = v; return true }, remove: (k) => { delete m[k] }, _m: m }
}

const SEKOLAH = {
  npsn: '20219999',
  namaSekolah: 'SD Negeri Contoh 1',
  kecamatan: 'Cikole',
  kabupaten: 'Kota Bandung',
  provinsi: 'Jawa Barat',
  alamat: 'Jl. Contoh No. 1',
  tahunAnggaran: '2026',
  pejabat: { ks: { nama: 'Budi Santoso, S.Pd.', nip: '197001011990031001' }, bendahara: { nama: 'Siti Aminah, S.Pd.', nip: '198002022005012002' } },
}

const BKU = {
  transactions: [
    { tanggalISO: '2026-01-05', bulan: 1, tahun: 2026, kodeKegiatan: '03.03.06.', kodeRekening: '', noBukti: 'BBU01', uraian: 'Terima Dana BOSP Tahap 1', penerimaan: 82560000, pengeluaran: 0, saldo: 82560000, tipe: 'PENERIMAAN_BOSP' },
    { tanggalISO: '2026-01-10', bulan: 1, tahun: 2026, kodeKegiatan: '03.03.06.', kodeRekening: '5.1.02.01.01.0052', noBukti: 'BNU01', uraian: 'Konsumsi rapat koordinasi', penerimaan: 0, pengeluaran: 300000, saldo: 82260000, tipe: 'PEMBAYARAN' },
    { tanggalISO: '2026-02-11', bulan: 2, tahun: 2026, kodeKegiatan: '03.03.12.', kodeRekening: '5.1.02.02.01.0013', noBukti: 'BNU02', uraian: 'Honorarium guru bulan Februari', penerimaan: 0, pengeluaran: 5000000, saldo: 77260000, tipe: 'PEMBAYARAN' },
    { tanggalISO: '2026-02-20', bulan: 2, tahun: 2026, kodeKegiatan: '', kodeRekening: '', noBukti: '', uraian: 'Saldo Bank Awal', penerimaan: 0, pengeluaran: 0, saldo: 77260000, tipe: 'SALDO_AWAL' },
  ],
  summary: { totalPenerimaan: 82560000, totalPengeluaran: 5300000, saldoAkhir: 77260000, months: [1, 2] },
}

describe('liveState — jembatan my-app → AsikAppState v1', () => {
  it('read-only: tidak mengubah storage', () => {
    const h = mem({ data_sekolah: SEKOLAH, bku_data: BKU })
    const before = JSON.stringify(h._m)
    buildLiveAsikState(h)
    expect(JSON.stringify(h._m)).toBe(before)
  })

  it('school dinormalisasi (namaSekolah→sekolah, kabupaten→kota, pejabat→kepsek/bendahara)', () => {
    const s = buildLiveAsikState(mem({ data_sekolah: SEKOLAH }))
    expect(s.school.sekolah).toBe('SD Negeri Contoh 1')
    expect(s.school.kota).toBe('Kota Bandung')
    expect(s.school.tahun).toBe('2026')
    expect(s.school.kepsekNama).toBe('Budi Santoso, S.Pd.')
    expect(s.school.bendaharaNama).toBe('Siti Aminah, S.Pd.')
    expect(s.school.instansi).toContain('KOTA')
    expect(s.app).toBe('ASIK')
    expect(s.version).toBe(1)
  })

  it('bku_data → bkuLedger (rowType benar) + drafts terklasifikasi', () => {
    const s = buildLiveAsikState(mem({ data_sekolah: SEKOLAH, bku_data: BKU }))
    expect(s.bkuLedger).toHaveLength(4)
    expect(s.bkuLedger[0].rowType).toBe('terima_dana')
    expect(s.bkuLedger[1].rowType).toBe('belanja')
    expect(s.bkuLedger[3].rowType).toBe('saldo_awal')
    expect(s.bkuLedger[0].penerimaan).toBe(82560000)

    // hanya baris pembayaran yang jadi draft
    expect(s.drafts).toHaveLength(2)
    expect(s.drafts[0].kategori).toBe('konsumsi')
    expect(s.drafts[1].kategori).toBe('honor')
    expect(s.drafts[0].jumlah).toBe(300000)
    expect(s.drafts[1].bulanKey).toBe('2026-02')
  })

  it('drafts kategori spj → transactions (autoGroupDraftsToSpj)', () => {
    const bku = {
      transactions: [
        { tanggalISO: '2026-03-05', bulan: 3, tahun: 2026, kodeKegiatan: '03.03.06.', kodeRekening: '5.1.02.01.01.0013', noBukti: 'BNU07', uraian: 'Pembelian ATK', penerimaan: 0, pengeluaran: 750000, saldo: 1000, tipe: 'PEMBAYARAN' },
      ],
    }
    const s = buildLiveAsikState(mem({ bku_data: bku }))
    expect(s.drafts[0].kategori).toBe('spj')
    expect(s.transactions.length).toBeGreaterThan(0)
    expect(s.transactions[0].noBukti).toBe('BNU07')
    expect(s.transactions[0].items[0].harga).toBe(750000)
  })

  it('guru+tendik → employees; logo → school.logoKiri/Kanan', () => {
    const s = buildLiveAsikState(mem({
      data_sekolah: SEKOLAH,
      data_guru: [{ nama: 'Agus Wijaya, S.Pd.', nip: '197501012000031002', jabatan: 'Guru', golongan: 'IV/a' }],
      data_tendik: [{ nama: 'Dewi Lestari', nip: '199001012015032003', jabatan: 'Bendahara' }],
      logo_dinas: 'data:image/png;base64,DINAS',
      logo_sekolah: 'data:image/png;base64,SEKOLAH',
    }))
    expect(s.employees).toHaveLength(2)
    expect(s.employees[0].jenisPtk).toBe('guru')
    expect(s.employees[1].jabatan).toBe('Bendahara')
    expect(s.school.logoKiri).toBe('data:image/png;base64,DINAS')
    expect(s.school.logoKanan).toBe('data:image/png;base64,SEKOLAH')
  })

  it('dokumen_kelengkapan_status → kelengkapanKodes', () => {
    const s = buildLiveAsikState(mem({
      dokumen_kelengkapan_status: { PBJ: 'Selesai', RK: 'Selesai', BAP: 'Proses', 'R-CVR': 'Selesai', DH: 'Belum' },
    }))
    expect(s.kelengkapanKodes.sort()).toEqual(['cover_lpj', 'register_kas', 'siplah'])
  })

  it('pbj_arsip → evidence ber-kind lainnya (tidak menaikkan kelengkapan SPJ palsu)', () => {
    const s = buildLiveAsikState(mem({
      pbj_arsip: [{ noBukti: 'BNU01', spesifikasi: 'ATK kelas', alokasi: 300000, tanggalISO: '2026-01-10' }],
    }))
    expect(s.evidence).toHaveLength(1)
    expect(s.evidence[0].kind).toBe('lainnya')
    expect(s.evidence[0].jumlah).toBe(300000)
    expect(s.evidence[0].status).toBe('ada')
  })

  it('kertas invalid jatuh ke default; valid diterima', () => {
    expect(buildLiveAsikState(mem({ kertas: 'A5' })).paperSize).toBe('F4')
    expect(buildLiveAsikState(mem({ kertas: 'Legal' })).paperSize).toBe('Legal')
  })

  it('storage kosong → state default valid (sanitizeState)', () => {
    const s = buildLiveAsikState(mem({}))
    expect(s).toEqual(sanitizeState(s))
    expect(s.drafts).toEqual([])
    expect(s.bkuLedger).toEqual([])
    expect(s.migratedFrom).toContain('my-app:live')
  })

  it('tidak membawa secret (key AI/auth tidak ada di state)', () => {
    const s = buildLiveAsikState(mem({ auth: true, ai_api_key: 'RAHASIA', data_sekolah: SEKOLAH }))
    expect(JSON.stringify(s)).not.toContain('RAHASIA')
    expect(s.ai).toBeUndefined()
  })

  it('default state tetap lolos computeDashboardKpi', () => {
    expect(() => buildLiveAsikState(mem({}))).not.toThrow()
    expect(getDefaultState().school).toEqual({})
  })
})

describe('liveState helpers', () => {
  it('txToLedgerRow memetakan semua tipe BKU', () => {
    const expectRow = (tipe, rowType) => expect(txToLedgerRow({ tipe, penerimaan: 1, pengeluaran: 0 }, 0).rowType).toBe(rowType)
    expectRow('SALDO_AWAL', 'saldo_awal')
    expectRow('PENERIMAAN_BOSP', 'terima_dana')
    expectRow('PERGESERAN_BANK', 'mutasi_kas')
    expectRow('TARIK_TUNAI', 'mutasi_kas')
    expectRow('SETOR_PAJAK', 'pajak')
    expectRow('BUNGA_BANK', 'bunga_bank')
    expectRow('PAJAK_BUNGA', 'pajak')
    expectRow('PEMBAYARAN', 'belanja')
    expectRow('LAINNYA', 'lainnya')
    expectRow('TIDAK_DIKENAL', 'lainnya')
    expect(Object.keys(TIPE_TO_ROWTYPE).length).toBe(10)
  })

  it('txToDraft memakai smartClassifyArkas2027 + bulanKey', () => {
    const d = txToDraft({ tanggalISO: '2026-04-15', kodeRekening: '5.1.02.04.01.0001', uraian: 'Transportasi dinas', pengeluaran: 250000 }, 0)
    expect(d.bulanKey).toBe('2026-04')
    expect(d.jumlah).toBe(250000)
    expect(d.kategori).toBe('transpor')
    expect(d.jenis).toBe('Perjalanan Dinas')
    expect(d.__source).toBe('bku')
  })

  it('kelengkapanKodesFromStatus hanya mengambil nilai Selesai', () => {
    expect(kelengkapanKodesFromStatus(null)).toEqual([])
    expect(kelengkapanKodesFromStatus({ RK: 'Selesai', BAP: 'Selesai' })).toEqual(['register_kas', 'bap_kas'])
    expect(kelengkapanKodesFromStatus({ RK: 'Proses' })).toEqual([])
    // semua id my-app punya padanan kode
    expect(Object.keys(KELENGKAPAN_ID_TO_KODE).length).toBe(12)
    expect(new Set(Object.values(KELENGKAPAN_ID_TO_KODE))).toEqual(new Set(REQUIRED_KELENGKAPAN_KODE.concat(['kritik_saran', 'pengaduan', 'daftar_hadir', 'surat_undangan'])))
  })

  it('autoGroupDraftsToSpj & smartClassifyArkas2027 tersedia dari asik-core', () => {
    expect(typeof autoGroupDraftsToSpj).toBe('function')
    expect(typeof smartClassifyArkas2027).toBe('function')
  })
})
