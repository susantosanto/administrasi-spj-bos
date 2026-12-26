/**
 * bkuTracker.js — Fitur BKU multi-bulan dipindahkan dari spjjf
 * (`js/modules/bku-parser.js`: `getBku12MonthsBreakdown`, `renderBkuKasCards`,
 *  pencarian draf, filter kategori) ke bentuk FUNGSI MURNI tanpa DOM, supaya
 * bisa diuji tanpa browser (mengikuti pola `bkuSummary.js`).
 *
 * Pemetaan data spjjf → ASIK:
 *  - `appState.bkuLedger` (semua baris kas)  → `items` (transactions `bku_data`)
 *  - `appState.drafts`    (baris belanja)    → baris `tipe === 'PEMBAYARAN'` non-pajak
 *  - `bulanKey` `YYYY-MM`                    → `bulan` (1-12) + `tahun`
 *
 * Status per bulan (identik spjjf):
 *  - `done`    → ada baris belanja (BNU) pada bulan itu
 *  - `nihil`   → ada mutasi kas, tapi tanpa belanja
 *  - `unworked`→ tidak ada baris sama sekali (bulan belum dikerjakan)
 */

import { getNamaKegiatan } from '../data/kodeReferensi'

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const num = (v) => Number(v) || 0

/** Tahun anggaran aktif: header > tahun terbanyak pada data > tahun berjalan. */
export function getTahunAktif(items = [], headerTahun = null) {
  const dariHeader = String(headerTahun || '').match(/20\d{2}/)
  if (dariHeader) return dariHeader[0]

  const hitung = {}
  for (const t of items) {
    const th = num(t.tahun)
    if (th) hitung[th] = (hitung[th] || 0) + 1
  }
  const urut = Object.keys(hitung).map(Number).sort((a, b) => hitung[b] - hitung[a])
  return urut.length ? String(urut[0]) : String(new Date().getFullYear())
}

/** Baris belanja riil = PEMBAYARAN yang bukan transaksi pajak. */
export function isBarisBelanja(t, isPajak) {
  if (t?.tipe !== 'PEMBAYARAN') return false
  return typeof isPajak === 'function' ? !isPajak(t) : true
}

/**
 * Breakdown 12 bulan untuk tahun anggaran `tahun`.
 *
 * @param {Array}  items      transaksi BKU (bku_data.transactions)
 * @param {object} opts
 * @param {string} [opts.tahun]   tahun anggaran; jika kosong diambil dari data
 * @param {Function} [opts.isPajak] predikat baris pajak (dipakai tab Pajak ASIK)
 * @returns {Array<{monthKey,namaBulan,shortBulan,status,ledgerCount,belanjaCount,
 *                  bnuCount,penerimaan,pengeluaran,belanja,saldoAwal,endSaldo}>}
 */
export function breakdown12Bulan(items = [], { tahun, isPajak } = {}) {
  const thn = String(tahun || getTahunAktif(items))
  const daftar = Array.isArray(items) ? items : []
  let carrySaldo = 0

  return NAMA_BULAN.map((namaBulan, idx) => {
    const mm = String(idx + 1).padStart(2, '0')
    const monthKey = `${thn}-${mm}`
    const bulan = idx + 1

    // urutkan berdasarkan tanggal supaya baris pertama/akhir stabil
    const mLedger = daftar
      .filter((t) => num(t.bulan) === bulan && (!t.tahun || num(t.tahun) === num(thn)))
      .sort((a, b) => String(a.tanggalISO || a.tanggalStr || '').localeCompare(String(b.tanggalISO || b.tanggalStr || '')))
    const mBelanja = mLedger.filter((t) => isBarisBelanja(t, isPajak))

    const bnuSet = new Set(mBelanja.map((t) => String(t.noBukti || '').trim()).filter(Boolean))
    const penerimaan = mLedger.reduce((s, t) => s + num(t.penerimaan), 0)
    const pengeluaran = mLedger.reduce((s, t) => s + num(t.pengeluaran ?? t.kredit), 0)
    const belanja = mBelanja.reduce((s, t) => s + num(t.pengeluaran ?? t.kredit), 0)

    // Saldo awal: baris pertama bulan itu (konvensi bkuSummary) — bila bulan
    // kosong, pakai saldo sisa (carry) dari bulan sebelumnya.
    const saldoAwal = mLedger.length > 0
      ? num(mLedger[0].saldo) - num(mLedger[0].penerimaan) + num(mLedger[0].pengeluaran ?? mLedger[0].kredit)
      : carrySaldo
    const endSaldo = mLedger.length > 0 ? num(mLedger[mLedger.length - 1].saldo) : carrySaldo
    if (mLedger.length > 0) carrySaldo = endSaldo

    let status = 'unworked'
    if (mBelanja.length > 0) status = 'done'
    else if (mLedger.length > 0) status = 'nihil'

    return {
      monthKey,
      bulan,
      namaBulan,
      shortBulan: namaBulan.slice(0, 3),
      status,
      ledgerCount: mLedger.length,
      belanjaCount: mBelanja.length,
      bnuCount: bnuSet.size,
      penerimaan,
      pengeluaran,
      belanja,
      saldoAwal,
      endSaldo,
    }
  })
}

/**
 * Saldo & balance untuk satu lingkup (satu bulan atau semua bulan).
 * Definisi spjjf: `saldoAwal + penerimaan − pengeluaran ≈ saldoAkhir`.
 *
 * @param {Array}  itemsScope    transaksi pada lingkup aktif
 * @param {object} opts
 * @param {number} [opts.saldoAwalScope] saldo awal lingkup (0 untuk "Semua")
 * @param {number} [opts.toleransi]      toleransi selisih (default Rp 5)
 */
export function hitungBalanceBku(itemsScope = [], { saldoAwalScope = 0, toleransi = 5 } = {}) {
  const daftar = Array.isArray(itemsScope) ? itemsScope : []
  const totPen = daftar.reduce((s, t) => s + num(t.penerimaan), 0)
  const totPeng = daftar.reduce((s, t) => s + num(t.pengeluaran ?? t.kredit), 0)
  const penCnt = daftar.filter((t) => num(t.penerimaan) > 0).length
  const pengCnt = daftar.filter((t) => num(t.pengeluaran ?? t.kredit) > 0).length

  const saldoAkhirScope = daftar.length > 0 ? num(daftar[daftar.length - 1].saldo) : saldoAwalScope
  const selisih = (num(saldoAwalScope) + totPen - totPeng) - saldoAkhirScope

  return {
    totPen,
    totPeng,
    penCnt,
    pengCnt,
    saldoAwalScope: num(saldoAwalScope),
    saldoAkhirScope,
    selisih,
    isKlop: Math.abs(selisih) <= toleransi,
  }
}

/**
 * Pencarian lintas kolom (mengikuti `renderDraftsTable` spjjf).
 * Token dipisah spasi; SEMUA token harus cocok (AND).
 *
 * @param {Array}  rows
 * @param {string} kueri   teks bebas
 * @param {object} [opts]  { catLabelMap: {kategori: label} }
 */
export function cariTransaksiBKU(rows = [], kueri = '', opts = {}) {
  const tokens = String(kueri || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return rows
  const catLabelMap = opts.catLabelMap || {}

  return rows.filter((r) => {
    const namaKeg = r.kodeKegiatan ? getNamaKegiatan(r.kodeKegiatan) : ''
    const hay = [
      r.noBukti || '',
      r.uraian || '',
      r.kodeRekening || '',
      r.kodeKegiatan || '',
      namaKeg || '',
      r.tanggalStr || '',
      r.tanggalISO || '',
      r.tipe || '',
      r.kategori || '',
      catLabelMap[r.kategori] || '',
      String(r.penerimaan || 0),
      String(r.pengeluaran ?? r.kredit ?? 0),
    ].join(' ').toLowerCase()
    return tokens.every((tok) => hay.includes(tok))
  })
}

/**
 * Label opsi <select> bulan — menyandera status seperti spjjf
 * ("(3 BNU)", " (Nihil Belanja)", " — Belum Dikerjakan").
 */
export function labelOpsiBulan(breakdown, tahun) {
  const thn = String(tahun || '')
  const daftar = [{ value: 'Semua', label: `Semua Bulan${thn ? ` (${thn})` : ''}` }]
  for (const m of breakdown) {
    let suffix = ''
    if (m.status === 'unworked') suffix = ' — Belum Dikerjakan'
    else if (m.status === 'nihil') suffix = ' (Nihil Belanja)'
    else suffix = ` (${m.bnuCount} BNU)`
    daftar.push({ value: String(m.bulan), label: `${m.namaBulan}${suffix}` })
  }
  return daftar
}

export default breakdown12Bulan
