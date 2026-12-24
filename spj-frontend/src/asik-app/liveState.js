// ASIK — liveState: jembatan READ-ONLY storageHelper my-app → AsikAppState v1.
// Sumber: spj_data_sekolah, spj_data_guru/tendik, spj_bku_data, spj_pajak_manual,
// spj_dokumen_kelengkapan_status, spj_pbj_arsip, spj_dokumen_lpj, spj_kertas, spj_notes,
// spj_logo_dinas/spj_logo_sekolah.
// TIDAK menulis, TIDAK menghapus, TIDAK menyentuh key lama. Semua hasil melewati
// sanitizeState asik-core agar invariant terpenuhi.
import {
  getDefaultState,
  sanitizeState,
  normalizeSpjSchool,
  smartClassifyArkas2027,
  autoGroupDraftsToSpj,
  getMonthKeyFromIso,
  getDefaultCustomArkasRules,
} from '../asik-core/index'

// id dokumen kelengkapan my-app (DokumenKelengkapanPage CATEGORIES) → kode DOKUMEN_KELENGKAPAN asik-core
export const KELENGKAPAN_ID_TO_KODE = {
  PBJ: 'siplah',
  RK: 'register_kas',
  BAP: 'bap_kas',
  PB: 'papan_bos',
  KS: 'kritik_saran',
  PD: 'pengaduan',
  'R-CVR': 'cover_lpj',
  'R-SKT': 'sekat_cover',
  'R-ALR': 'realisasi_dana',
  'R-ILB': 'instrumen_bos',
  DH: 'daftar_hadir',
  SU: 'surat_undangan',
}

// tipe transaksi BKU my-app (bkuParser TRANSACTION_TYPES) → rowType asik-core (BKU_ROW_TYPE)
export const TIPE_TO_ROWTYPE = {
  SALDO_AWAL: 'saldo_awal',
  PENERIMAAN_BOSP: 'terima_dana',
  PUNGUT_PPH: 'lainnya',
  PERGESERAN_BANK: 'mutasi_kas',
  SETOR_PAJAK: 'pajak',
  TARIK_TUNAI: 'mutasi_kas',
  BUNGA_BANK: 'bunga_bank',
  PAJAK_BUNGA: 'pajak',
  PEMBAYARAN: 'belanja',
  LAINNYA: 'lainnya',
}

const isArr = (v) => Array.isArray(v)
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)

function bulanKeyOf(t) {
  if (t && t.bulan && t.tahun) return `${t.tahun}-${String(t.bulan).padStart(2, '0')}`
  return getMonthKeyFromIso(String((t && (t.tanggalISO || t.tanggalStr)) || ''))
}

/** transaksi BKU → BkuLedgerRow (asik-core). */
export function txToLedgerRow(t, idx) {
  const iso = String(t.tanggalISO || t.tanggalStr || '')
  const penerimaan = n(t.penerimaan)
  const pengeluaran = n(t.pengeluaran)
  return {
    id: `bku-${idx + 1}`,
    no: idx + 1,
    tanggal: iso,
    bulanKey: bulanKeyOf(t),
    program: String(t.kodeKegiatan || ''),
    rekening: String(t.kodeRekening || ''),
    noBukti: String(t.noBukti || ''),
    uraian: String(t.uraian || ''),
    penerimaan,
    pengeluaran,
    saldo: n(t.saldo),
    rowType: TIPE_TO_ROWTYPE[t.tipe] || (pengeluaran > 0 ? 'belanja' : 'lainnya'),
    jenis: String(t.tipe || ''),
    kategori: t.kategori || undefined,
  }
}

/** transaksi PEMBAYARAN → BkuDraft terklasifikasi smartClassifyArkas2027. */
export function txToDraft(t, idx, rules) {
  const iso = String(t.tanggalISO || t.tanggalStr || '')
  const cls = smartClassifyArkas2027(String(t.kodeRekening || ''), String(t.uraian || ''), String(t.kodeKegiatan || ''), { rules })
  return {
    id: `dr-bku-${idx + 1}`,
    tanggal: iso,
    bulanKey: bulanKeyOf(t),
    program: String(t.kodeKegiatan || ''),
    rekening: String(t.kodeRekening || ''),
    noBukti: String(t.noBukti || ''),
    uraian: String(t.uraian || ''),
    kategori: cls.kategori,
    jenis: cls.jenis,
    jumlah: n(t.pengeluaran),
    __source: 'bku',
    __confidence: cls.confidence,
  }
}

/** status dokumen kelengkapan my-app → daftar kode asik-core yang terpenuhi. */
export function kelengkapanKodesFromStatus(statusMap) {
  if (!isObj(statusMap)) return []
  const out = []
  for (const [id, val] of Object.entries(statusMap)) {
    if (String(val) !== 'Selesai') continue
    const kode = KELENGKAPAN_ID_TO_KODE[id]
    if (kode) out.push(kode)
  }
  return out
}

function buildSchool(sekolah, logoDinas, logoKananSekolah) {
  const raw = isObj(sekolah) ? { ...sekolah } : {}
  // kop: slot kiri = logo dinas/pemda, slot kanan = logo sekolah (lihat buildKopHtml)
  if (logoDinas) raw.logoKiri = logoDinas
  if (logoKananSekolah) raw.logoKanan = logoKananSekolah
  const s = normalizeSpjSchool(raw)
  if (!s.instansi && s.kota) s.instansi = `${/kota/i.test(String(s.kota)) ? 'KOTA' : 'KABUPATEN'} ${String(s.kota)}`
  return s
}

function buildEmployees(guru, tendik) {
  const out = []
  const push = (list, jenis) => {
    if (!isArr(list)) return
    list.forEach((p, i) => {
      if (!isObj(p)) return
      out.push({
        id: `emp-${jenis}-${i + 1}`,
        nama: String(p.nama || ''),
        nip: String(p.nip || ''),
        jabatan: String(p.jabatan || p.jenisPtk || ''),
        golongan: String(p.golongan || ''),
        hadir: p.hadir !== false,
        jenisPtk: jenis,
        status: String(p.status || ''),
        roleHonor: String(p.roleHonor || ''),
      })
    })
  }
  push(guru, 'guru')
  push(tendik, 'tendik')
  return out
}

function buildPejabat(pejabat) {
  if (!isObj(pejabat)) return []
  return Object.entries(pejabat).map(([role, v]) => ({
    role,
    nama: String((isObj(v) && v.nama) || ''),
    nip: String((isObj(v) && v.nip) || ''),
  }))
}

function buildEvidence(arsip) {
  if (!isArr(arsip)) return []
  return arsip.map((r, i) => {
    if (!isObj(r)) return null
    const title = String(r.spesifikasi || r.uraian || r.namaPenyedia || 'Dokumen PBJ')
    return {
      id: `pbj-${i + 1}`,
      kind: 'lainnya', // sengaja BUKAN kwitansi/nota/bast/shp/sp agar tidak menaikkan kelengkapan SPJ secara palsu
      title,
      noBukti: String(r.noBukti || r.nomor || r.noAcuan || '') || undefined,
      tanggal: String(r.tanggalISO || r.tglPesanan || r.tanggal || '') || undefined,
      jumlah: r.alokasi === undefined && r.grandTotal === undefined && r.total === undefined
        ? undefined
        : n(r.alokasi ?? r.grandTotal ?? r.total),
      source: 'pbj_arsip',
      storage: 'arsip_digital',
      status: 'ada',
    }
  }).filter(Boolean)
}

/**
 * Bangun AsikAppState v1 dari storage my-app. READ-ONLY.
 * @param {{get:(k:string,d?:any)=>any}} helper storageHelper-like
 * @returns {import('../asik-core/index').AsikAppStateV1}
 */
export function buildLiveAsikState(helper) {
  const get = (k, d = null) => {
    try { return helper.get(k, d) } catch { return d }
  }
  const base = getDefaultState()

  const sekolah = get('data_sekolah')
  const school = buildSchool(sekolah, get('logo_dinas'), get('logo_sekolah'))

  const bku = get('bku_data')
  const txs = isObj(bku) && isArr(bku.transactions) ? bku.transactions : []
  const bkuLedger = txs.map(txToLedgerRow)

  const rules = getDefaultCustomArkasRules()
  const pembayaran = txs.filter((t) => isObj(t) && (t.tipe === 'PEMBAYARAN' || n(t.pengeluaran) > 0))
  const drafts = pembayaran.map((t, i) => txToDraft(t, i, rules))
  const spj = autoGroupDraftsToSpj(drafts, [], [])

  const pajak = get('pajak_manual')
  const notes = get('notes')
  const lpjRaw = get('dokumen_lpj')
  const kelStatus = get('dokumen_kelengkapan_status')

  const lpj = {}
  if (isObj(lpjRaw)) lpj.spj_dokumen_lpj = lpjRaw
  if (isObj(kelStatus)) lpj.spj_dokumen_kelengkapan_status = kelStatus
  const nomorSurat = get('nomor_surat')
  if (nomorSurat) lpj.spj_nomor_surat = nomorSurat
  const realisasiMeta = get('realisasi_meta')
  if (realisasiMeta) lpj.spj_realisasi_meta = realisasiMeta

  const state = {
    ...base,
    paperSize: ['F4', 'A4', 'Legal', 'Letter'].includes(String(get('kertas'))) ? String(get('kertas')) : base.paperSize,
    school,
    employees: buildEmployees(get('data_guru'), get('data_tendik')),
    pejabat: buildPejabat(isObj(sekolah) ? sekolah.pejabat : null),
    drafts,
    bkuLedger,
    transactions: spj.transactions,
    pajakItems: isArr(pajak) ? pajak : [],
    evidence: buildEvidence(get('pbj_arsip')),
    notes: isArr(notes) ? notes : [],
    lpj,
    kelengkapanKodes: kelengkapanKodesFromStatus(kelStatus),
    migratedFrom: ['my-app:live'],
  }

  return sanitizeState(state)
}

export default buildLiveAsikState
