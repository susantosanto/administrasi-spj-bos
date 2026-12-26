import { describe, expect, it } from 'vitest'
import {
  NAMA_BULAN,
  breakdown12Bulan,
  cariTransaksiBKU,
  getTahunAktif,
  hitungBalanceBku,
  isBarisBelanja,
  labelOpsiBulan,
} from '../bkuTracker'

const isPajak = (t) => t.tipe === 'SETOR_PAJAK'

const tx = (over = {}) => ({
  row: 1,
  bulan: 1,
  tahun: 2026,
  tanggalISO: '2026-01-05',
  tanggalStr: '05-01-2026',
  noBukti: 'BNU01',
  uraian: 'Pembelian ATK kelas 1',
  kodeRekening: '5.1.02.01.01.0024',
  kodeKegiatan: '5.1.02.01.01',
  tipe: 'PEMBAYARAN',
  penerimaan: 0,
  pengeluaran: 100000,
  kredit: 100000,
  debet: 0,
  saldo: 900000,
  ...over,
})

// Data contoh: Januari punya saldo awal + belanja, Februari hanya penerimaan
// (nihil belanja), Maret tidak ada baris sama sekali (belum dikerjakan).
const dataUji = [
  tx({ row: 2, bulan: 1, tipe: 'SALDO_AWAL', noBukti: '', uraian: 'Saldo Awal', pengeluaran: 0, kredit: 0, saldo: 1000000 }),
  tx({ row: 3, bulan: 1, saldo: 950000, pengeluaran: 50000, kredit: 50000 }),
  tx({ row: 4, bulan: 1, noBukti: 'BNU02', uraian: 'Honorarium guru', saldo: 900000, pengeluaran: 50000, kredit: 50000 }),
  tx({ row: 5, bulan: 2, noBukti: 'BBU01', uraian: 'Dana BOSP tahap 1', tipe: 'PENERIMAAN_BOSP', penerimaan: 2000000, debet: 2000000, pengeluaran: 0, kredit: 0, saldo: 2900000 }),
]

describe('getTahunAktif', () => {
  it('mengutamakan tahun dari header, lalu tahun terbanyak pada data', () => {
    expect(getTahunAktif(dataUji, 'TA 2026/2027')).toBe('2026')
    expect(getTahunAktif(dataUji, null)).toBe('2026')
    expect(getTahunAktif([], 'Anggaran 2030')).toBe('2030')
    expect(getTahunAktif([], null)).toBe(String(new Date().getFullYear()))
  })
})

describe('isBarisBelanja', () => {
  it('hanya PEMBAYARAN non-pajak yang dihitung belanja', () => {
    expect(isBarisBelanja(tx(), isPajak)).toBe(true)
    expect(isBarisBelanja(tx({ tipe: 'SETOR_PAJAK' }), isPajak)).toBe(false)
    expect(isBarisBelanja(tx({ tipe: 'SALDO_AWAL' }), isPajak)).toBe(false)
    expect(isBarisBelanja(tx({ tipe: 'PENERIMAAN_BOSP' }), isPajak)).toBe(false)
  })
})

describe('breakdown12Bulan', () => {
  const hasil = breakdown12Bulan(dataUji, { tahun: '2026', isPajak })

  it('mengembalikan 12 bulan berurutan dengan nama yang benar', () => {
    expect(hasil).toHaveLength(12)
    expect(hasil[0].namaBulan).toBe('Januari')
    expect(hasil[11].namaBulan).toBe('Desember')
    expect(hasil[0].monthKey).toBe('2026-01')
    expect(hasil[11].monthKey).toBe('2026-12')
  })

  it('menandai status done / nihil / unworked sesuai isi bulan', () => {
    expect(hasil[0].status).toBe('done')      // ada BNU
    expect(hasil[1].status).toBe('nihil')     // mutasi kas tanpa belanja
    expect(hasil[2].status).toBe('unworked')  // tidak ada baris sama sekali
    expect(hasil[11].status).toBe('unworked')
  })

  it('menghitung belanja, BNU unik, dan mutasi per bulan', () => {
    expect(hasil[0].belanja).toBe(100000)
    expect(hasil[0].belanjaCount).toBe(2)
    expect(hasil[0].bnuCount).toBe(2)          // BNU01 + BNU02 (saldo awal diabaikan)
    expect(hasil[0].ledgerCount).toBe(3)
    expect(hasil[1].penerimaan).toBe(2000000)
    expect(hasil[1].pengeluaran).toBe(0)
  })

  it('saldo awal bulan pertama = baris pertama, lalu carry ke bulan kosong', () => {
    expect(hasil[0].saldoAwal).toBe(1000000)
    expect(hasil[0].endSaldo).toBe(900000)
    // Februari punya baris → saldo awal diturunkan dari barisnya sendiri
    expect(hasil[1].saldoAwal).toBe(900000)
    expect(hasil[1].endSaldo).toBe(2900000)
    // Maret kosong → memakai sisa saldo Februari (carry)
    expect(hasil[2].saldoAwal).toBe(2900000)
    expect(hasil[2].endSaldo).toBe(2900000)
  })
})

describe('hitungBalanceBku', () => {
  const januari = dataUji.filter((t) => t.bulan === 1)

  it('saldo awal + penerimaan − pengeluaran = saldo akhir (Klop)', () => {
    const b = hitungBalanceBku(januari, { saldoAwalScope: 1000000 })
    expect(b.totPen).toBe(0)
    expect(b.totPeng).toBe(100000)
    expect(b.saldoAkhirScope).toBe(900000)
    expect(b.selisih).toBe(0)
    expect(b.isKlop).toBe(true)
  })

  it('saldo awal salah → selisih terdeteksi (bukan Klop)', () => {
    const b = hitungBalanceBku(januari, { saldoAwalScope: 500000 })
    expect(b.selisih).toBe(-500000)
    expect(b.isKlop).toBe(false)
  })

  it('lingkup kosong dianggap klop dengan saldo awal lingkup', () => {
    const b = hitungBalanceBku([], { saldoAwalScope: 2900000 })
    expect(b.saldoAkhirScope).toBe(2900000)
    expect(b.isKlop).toBe(true)
    expect(b.penCnt).toBe(0)
    expect(b.pengCnt).toBe(0)
  })
})

describe('cariTransaksiBKU', () => {
  it('mengembalikan semua baris bila kueri kosong', () => {
    expect(cariTransaksiBKU(dataUji, '   ')).toHaveLength(dataUji.length)
  })

  it('semua token harus cocok (AND) lintas kolom', () => {
    expect(cariTransaksiBKU(dataUji, 'bnu01 atk')).toHaveLength(1)
    expect(cariTransaksiBKU(dataUji, 'bnu01 honorarium')).toHaveLength(0)
    expect(cariTransaksiBKU(dataUji, 'Dana BOSP')).toHaveLength(1)
    expect(cariTransaksiBKU(dataUji, '2000000')).toHaveLength(1)
    // 4 baris contoh berbagi kode rekening yang sama (default data uji)
    expect(cariTransaksiBKU(dataUji, '5.1.02.01.01.0024')).toHaveLength(4)
  })

  it('label kategori dari opsi turut dicari', () => {
    const rows = [tx({ kategori: 'atk' })]
    expect(cariTransaksiBKU(rows, 'atk')).toHaveLength(1)
    expect(cariTransaksiBKU(rows, 'ATK', { catLabelMap: { atk: 'ATK' } })).toHaveLength(1)
    expect(cariTransaksiBKU(rows, 'honor', { catLabelMap: { atk: 'ATK' } })).toHaveLength(0)
  })
})

describe('labelOpsiBulan', () => {
  const breakdown = breakdown12Bulan(dataUji, { tahun: '2026', isPajak })
  const opsi = labelOpsiBulan(breakdown, '2026')

  it('opsi pertama selalu Semua Bulan berbasis tahun', () => {
    expect(opsi[0]).toEqual({ value: 'Semua', label: 'Semua Bulan (2026)' })
    expect(opsi).toHaveLength(13)
  })

  it('menyandera status bulan pada labelnya', () => {
    expect(opsi[1].label).toBe('Januari (2 BNU)')
    expect(opsi[2].label).toBe('Februari (Nihil Belanja)')
    expect(opsi[3].label).toBe('Maret — Belum Dikerjakan')
    expect(opsi[12].label).toBe(`${NAMA_BULAN[11]} — Belum Dikerjakan`)
  })
})
