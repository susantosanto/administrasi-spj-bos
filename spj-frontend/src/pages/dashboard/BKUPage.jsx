import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import storageHelper from '../../utils/storageHelper'
import Topbar from '../../components/layout/Topbar'
import { useToast } from '../../components/ui/Toast'
import UploadSurface from '../../components/ui/UploadSurface'
import { useLoading } from '../../contexts/LoadingContext'
import { requireWrite } from '../../services/licenseService'
import { logActivity } from '../../utils/activityLog'
import bkuParser, { filterByMonth, redetectTypes } from '../../utils/bkuParser'
import { deteksiJenisPajak } from '../../utils/dokPajak'
import { getNamaKegiatan } from '../../data/kodeReferensi'
import { kategoriDenganKoreksi, simpanKoreksi, cocokKoreksiGrup, PILIHAN_KATEGORI_UNIK, LABEL_KATEGORI, WARNA_KATEGORI, grupDenganDominan } from '../../utils/bkuKategori'
import { breakdown12Bulan, hitungBalanceBku, cariTransaksiBKU, labelOpsiBulan, getTahunAktif, isBarisBelanja } from '../../utils/bkuTracker'
import { Button } from '../../components/ui/button'
import UploadDropzone from '../../components/ui/UploadDropzone'
import KategoriPicker from '../../components/bku/KategoriPicker'
import ErrorBoundary from '../../components/ui/ErrorBoundary'
import BKUSidebar from '../../components/bku/BKUSidebar'
import BKUSidebarPajakMini from '../../components/bku/BKUSidebarPajakMini'
import { hitungRingkasan } from '../../utils/bkuSummary'
import BKUUploadPdf from '../../components/bku/BKUUploadPdf'
import BukuPembantuPanel from '../../components/bku/BukuPembantuPanel'

// Label badge kategori BKU (Sprint 004 A.2) — konsisten dengan LABEL_KATEGORI
const KATEGORI_BADGE_LABEL = {
  honor: 'Honorarium',
  perjalanan_dinas: 'Perjalanan Dinas',
  mamin: 'Makan & Minum',
  atk: 'ATK',
  pemeliharaan: 'Pemeliharaan',
  lomba_workshop: 'Lomba & Workshop',
  operasional: 'Operasional',
  buku: 'Buku & Bahan Ajar',
}

// ─── Helpers ───────────────────────────────────────────────────

const fmt = (n) => (n ?? 0).toLocaleString('id-ID')

const TYPE_BADGES = {
  PENERIMAAN_BOSP: { bg: 'bg-green-100 text-green-800', label: 'Dana BOSP' },
  PUNGUT_PPH: { bg: 'bg-yellow-100 text-yellow-800', label: 'Pungut PPh' },
  PERGESERAN_BANK: { bg: 'bg-blue-100 text-blue-800', label: 'Pergeseran' },
  SETOR_PAJAK: { bg: 'bg-red-100 text-red-800', label: 'Setor Pajak' },
  TARIK_TUNAI: { bg: 'bg-orange-100 text-orange-800', label: 'Tarik Tunai' },
  BUNGA_BANK: { bg: 'bg-teal-100 text-teal-800', label: 'Bunga Bank' },
  PAJAK_BUNGA: { bg: 'bg-rose-100 text-rose-800', label: 'Pajak Bunga' },
  PEMBAYARAN: { bg: 'bg-gray-100 text-gray-700', label: 'Pembayaran' },
  SALDO_AWAL: { bg: 'bg-purple-100 text-purple-800', label: 'Saldo Awal' },
  LAINNYA: { bg: 'bg-gray-100 text-gray-500', label: '-' },
}

// Month names — sync with bkuParser.js
const MONTH_NAMES = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']

// Label tujuan panel "Sebar ke Modul" (jembatan kategori — baca-saja).
const ROUTE_LABEL = {
  'dokumen-lpj': 'Dokumen SPJ / LPJ',
  'dokumen-kelengkapan': 'Dokumen Kelengkapan',
}

// Tab Pajak: tipe transaksi pajak (satu sumber, view filter)
// Catatan parser: BPU/BNU + pengeluaran selalu jadi PEMBAYARAN (aturan user),
// jadi deteksi pajak juga lewat kata kunci uraian agar baris pungut/setor
// yang tercatat sebagai PEMBAYARAN tetap masuk tab Pajak.
const PAJAK_TYPES = ['PUNGUT_PPH', 'SETOR_PAJAK', 'PAJAK_BUNGA']
const PAJAK_KEYWORDS = ['pungut', 'setor pph', 'setor pajak', 'pajak bunga', 'pph 21', 'pph 22', 'pph 23', 'ppn', 'ntpn', 'billing', 'coretax']
const isPajak = (t) => {
  if (PAJAK_TYPES.includes(t?.tipe)) return true
  const u = String(t?.uraian || '').toLowerCase()
  return PAJAK_KEYWORDS.some((k) => u.includes(k))
}
// Badge tab Pajak: pakai badge tipe bila sudah pajak, else infer dari uraian (reuse label Pungut/Setor)
const pajakBadge = (t) => {
  if (PAJAK_TYPES.includes(t?.tipe)) return TYPE_BADGES[t.tipe] || TYPE_BADGES.LAINNYA
  const u = String(t?.uraian || '').toLowerCase()
  if (u.includes('pungut')) return TYPE_BADGES.PUNGUT_PPH
  return TYPE_BADGES.SETOR_PAJAK
}

// Coretax — billing pajak dibuat di Coretax DJP
const CORETAX_URL = 'https://coretaxdjp.pajak.go.id/'

// ─── Component ─────────────────────────────────────────────────

export default function BKUPage() {
  const { withLoading } = useLoading()
  const [items, setItems] = useState([])
  const [filterBulan, setFilterBulan] = useState('Semua')
  const [isUploading, setIsUploading] = useState(false)
  const [uploadedInfo, setUploadedInfo] = useState(null) // { header, summary }
  const [availableMonths, setAvailableMonths] = useState([])
  const [sidebarTransaction, setSidebarTransaction] = useState(null)
  const [sidebarPajakMini, setSidebarPajakMini] = useState(null)
  // Sumber upload terakhir untuk strip progresif (nama file + waktu).
  const [sumberBku, setSumberBku] = useState({ file: null, at: null })
  const [selectedRowKey, setSelectedRowKey] = useState(null)
  // Tab Belanja (default) + Pajak — satu sumber transaksi, view filter
  const [activeTab, setActiveTab] = useState('belanja')
  const [filterBulanPajak, setFilterBulanPajak] = useState('Semua')
  const [sortPajak, setSortPajak] = useState('tanggal-asc')
  // T2 — satu NoBukti satu grup expandable (dominan dari kode rekening)
  const [grupExpand, setGrupExpand] = useState({})
  const toggleGrup = (key) => setGrupExpand((prev) => ({ ...prev, [key]: !prev[key] }))
  // Fitur spjjf: pencarian lintas kolom, filter kategori, Smart BNU on/off
  const [pencarian, setPencarian] = useState('')
  const [filterKategori, setFilterKategori] = useState('all')
  const [smartBnu, setSmartBnu] = useState(true)
  const [sebarBuka, setSebarBuka] = useState(false)
  const navigate = useNavigate()
  // Tutup panel "Sebar ke Modul" dengan Escape.
  useEffect(() => {
    if (!sebarBuka) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setSebarBuka(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sebarBuka])
  const toast = useToast()
  const fileInputRef = useRef(null)

  // Satu definisi ringkasan untuk KEDUA pintu masuk (Excel & PDF).
  // Definisi & bentuknya ada di utils/bkuSummary.js — ADR §T.
  const recalcSummary = hitungRingkasan

  // ─── Load from Storage (shared) ──────────────────────────────

  const loadFromStorage = (showToast = false) => {
    const stored = storageHelper.get('bku_data', null)
    if (stored && stored.transactions && stored.transactions.length > 0) {
      // Re-detect tipe untuk migrasi data lama (misal: BPU yg dulu dikenali SETOR_PAJAK)
      const migrated = redetectTypes(stored.transactions)
      // Simpan hasil migrasi ke localStorage
      storageHelper.set('bku_data', { ...stored, transactions: migrated })

      setItems(migrated)
      const realSummary = recalcSummary(migrated)
      // Pulihkan sidebar detail bila ada baris yang sedang dibuka sebelum pindah halaman.
      try {
        const buka = storageHelper.get('bku_sidebar_terbuka', null)
        const cocok = buka && Number.isInteger(buka.row)
          ? migrated.find((t) => t.row === buka.row && t.tipe === 'PEMBAYARAN')
          : null
        if (cocok) {
          setSidebarTransaction(cocok)
          setSelectedRowKey(cocok.row || 0)
        } else if (buka) {
          storageHelper.remove('bku_sidebar_terbuka')
        }
      } catch { /* abaikan — sidebar tetap tertutup */ }
      // Sprint 025: teruskan riwayat impor PDF agar penanda periode tampil.
      setUploadedInfo({ header: stored.header, summary: realSummary, riwayatImporPdf: stored.riwayatImporPdf || [] })
      setSumberBku({ file: stored.sourceFile || null, at: stored.uploadedAt || null })
      setAvailableMonths(realSummary.months)
      setFilterBulan('Semua')
      if (showToast) {
        toast.success(`Data BKU di-refresh: ${realSummary.totalTransactions} transaksi`)
      }
      return realSummary
    }
    if (showToast) {
      toast.info('Tidak ada data BKU tersimpan. Upload file Excel terlebih dahulu.')
    }
    return null
  }

  // Load stored data on mount
  useEffect(() => {
    loadFromStorage()
  }, [])

  // ─── Keyboard shortcut: Escape closes sidebar ────────────
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') closeSidebar()
    }
    if (sidebarTransaction) {
      document.addEventListener('keydown', handleKey)
      return () => document.removeEventListener('keydown', handleKey)
    }
  }, [sidebarTransaction])

  // ─── Upload Handler ───────────────────────────────────────────

  const handleFileUpload = async (e) => {
    if (!requireWrite(toast)) return
    const file = e.target.files[0]
    if (!file) return

    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      toast.error('File harus berformat Excel (.xlsx atau .xls)')
      return
    }

    setIsUploading(true)
    try {
      const result = await withLoading(() => bkuParser.parseBKUExcel(file), 'Memproses data BKU', 'Membaca file Excel')

      if (result.transactions.length === 0) {
        toast.error('Tidak ada data transaksi yang ditemukan di file BKU')
        return
      }

      // Save to state and storage
      setItems(result.transactions)
      setUploadedInfo({ header: result.header, summary: result.summary })
      setAvailableMonths(result.summary.months)
      setFilterBulan('Semua')

      // Save to localStorage
      storageHelper.set('bku_data', {
        transactions: result.transactions,
        header: result.header,
        summary: result.summary,
        footer: result.footer,
        uploadedAt: result.parsedAt,
        sourceFile: file.name,
      })
      setSumberBku({ file: file.name, at: result.parsedAt })

      // Upload selesai — area upload tetap tampil (satu konsep, tanpa toggle).

      logActivity({
        type: 'bku_upload',
        title: `Upload BKU ${result.summary.totalTransactions} transaksi`,
        detail: `${monthNames} • Saldo Rp ${fmt(result.summary.saldoAkhir)}`,
      })

      // Build success message
      const monthNames = result.summary.months.map(m => MONTH_NAMES[m - 1]).join(', ')
      const warnings = result.warnings.length > 0
        ? `\n⚠️ Peringatan: ${result.warnings.join(', ')}`
        : ''

      toast.success(
        `✅ BKU berhasil diupload!\n` +
        `${result.summary.totalTransactions} transaksi (${monthNames})\n` +
        `Penerimaan: Rp ${fmt(result.summary.totalPenerimaan)}\n` +
        `Pengeluaran: Rp ${fmt(result.summary.totalPengeluaran)}\n` +
        `Saldo Akhir: Rp ${fmt(result.summary.saldoAkhir)}` +
        (result.summary.isBalanced ? '\n✅ Balance' : '\n⚠️ Tidak balance') +
        warnings
      )
    } catch (error) {
      console.error('BKU upload error:', error)
      toast.error(`❌ Gagal memproses file: ${error.message}`)
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  // ─── Refresh Handler ──────────────────────────────────────────

  const handleRefresh = () => {
    loadFromStorage(true)
  }

  // ─── Filter ───────────────────────────────────────────────────

  // T2 — satu NoBukti satu grup + dominan dari kode rekening + filter cerdas per grup
  // SATU sumber transaksi (items); tab hanya view filter
  const itemsBelanja = items.filter((t) => !isPajak(t))
  const itemsPajakAll = items.filter(isPajak)
  const baseItems = filterByMonth(itemsBelanja, filterBulan)

  // ── Fitur spjjf: tracker 12 bulan + balance per lingkup ──
  const tahunAktif = getTahunAktif(items, uploadedInfo?.header?.tahunAnggaran)
  const breakdown = breakdown12Bulan(items, { tahun: tahunAktif, isPajak })
  const bulanAktif = filterBulan === 'Semua' ? null : breakdown.find((m) => m.bulan === Number(filterBulan))
  const opsiBulan = labelOpsiBulan(breakdown, tahunAktif)

  // Lingkup kas (semua baris termasuk saldo awal/pajak) untuk kartu & badge balance.
  // Saldo awal lingkup = baris pertama (saldo − penerimaan + pengeluaran) supaya
  // identitas `saldoAwal + pen − peng = saldoAkhir` teruji apa pun isi datanya.
  const itemsScopeKas = filterBulan === 'Semua'
    ? items
    : items.filter((t) => Number(t.bulan) === Number(filterBulan) && (!t.tahun || Number(t.tahun) === Number(tahunAktif)))
  const urutScope = [...itemsScopeKas].sort((a, b) => String(a.tanggalISO || a.tanggalStr || '').localeCompare(String(b.tanggalISO || b.tanggalStr || '')))
  const saldoAwalScope = urutScope.length > 0
    ? (Number(urutScope[0].saldo) || 0) - (Number(urutScope[0].penerimaan) || 0) + (Number(urutScope[0].pengeluaran ?? urutScope[0].kredit) || 0)
    : (bulanAktif ? bulanAktif.saldoAwal : 0)
  const balance = hitungBalanceBku(urutScope, { saldoAwalScope })

  // ── Fitur spjjf: pencarian lintas kolom + filter kategori ──
  const barisCari = cariTransaksiBKU(baseItems, pencarian)
  const barisTerkategori = filterKategori === 'all'
    ? barisCari
    : barisCari.filter((t) => (kategoriDenganKoreksi(t.kodeRekening, t.noBukti, t.tanggalISO || t.tanggalStr, t.row)?.kategori || '') === filterKategori)

  const semuaGrup = grupDenganDominan(barisTerkategori)
  // Smart BNU (spjjf `bkuSmartGrouping`): ON = kelompokkan baris se-NoBukti,
  // OFF = daftar datar (satu baris tampil sendiri tanpa header grup).
  const tampilGrup = smartBnu
    ? semuaGrup
    : barisTerkategori.map((t, i) => ({
        key: `solo-${t.row ?? i}-${i}`,
        noBukti: t.noBukti || '-',
        rows: [t],
      }))
  const filteredItems = tampilGrup.flatMap((g) => g.rows)
  const adaPencarian = pencarian.trim().length > 0
  const adaFilter = adaPencarian || filterKategori !== 'all'

  // Buka / Lipat Semua grup (spjjf `expandCollapseAllBkuGroups`).
  const kunciGrupBisaDibuka = tampilGrup.filter((g) => g.rows.length > 1).map((g) => g.key)
  const semuaTerbuka = kunciGrupBisaDibuka.length > 0 && kunciGrupBisaDibuka.every((k) => grupExpand[k])
  const toggleSemuaGrup = () => {
    setGrupExpand((prev) => {
      const harusBuka = kunciGrupBisaDibuka.some((k) => !prev[k])
      const next = { ...prev }
      for (const k of kunciGrupBisaDibuka) next[k] = harusBuka
      return next
    })
  }

  // ── "Sebar ke Modul": jembatan kategori ASIK (baca-saja, TANPA menyalin
  //    data) — menampilkan ke mana tiap kategori pada lingkup aktif dipetakan
  //    lewat REKENING_KE_MENU. Modul lain membaca `bku_data` langsung. ──
  const petaTujuan = {}
  for (const entry of PILIHAN_KATEGORI_UNIK) {
    if (entry.kategori && !petaTujuan[entry.kategori]) {
      petaTujuan[entry.kategori] = { menu: entry.menu || '', route: entry.route || '' }
    }
  }
  const barisSebar = []
  const hitungSebar = {}
  for (const t of filteredItems) {
    const k = kategoriDenganKoreksi(t.kodeRekening, t.noBukti, t.tanggalISO || t.tanggalStr, t.row)?.kategori
    if (!k) continue
    if (!hitungSebar[k]) {
      hitungSebar[k] = 0
      barisSebar.push({ kategori: k, label: LABEL_KATEGORI[k] || k, tujuan: petaTujuan[k] || null })
    }
    hitungSebar[k] += 1
  }
  barisSebar.sort((a, b) => a.label.localeCompare(b.label))

  // ─── Tab Pajak: filter bulan + sort tanggal/nominal, nominal lengkap ──
  const nominalPajak = (t) => (t.pengeluaran || t.kredit || 0) + (t.penerimaan || t.debet || 0)
  const pajakFiltered = filterByMonth(itemsPajakAll, filterBulanPajak)
  const pajakItems = [...pajakFiltered].sort((a, b) => {
    if (sortPajak === 'nominal-desc') return nominalPajak(b) - nominalPajak(a)
    if (sortPajak === 'nominal-asc') return nominalPajak(a) - nominalPajak(b)
    if (sortPajak === 'tanggal-desc') return String(b.tanggalISO || b.tanggalStr || '').localeCompare(String(a.tanggalISO || a.tanggalStr || ''))
    return String(a.tanggalISO || a.tanggalStr || '').localeCompare(String(b.tanggalISO || b.tanggalStr || ''))
  })
  const totalPajak = pajakItems.reduce((s, t) => s + nominalPajak(t), 0)

  // Kartu kas — mengikuti spjjf (`renderBkuKasCards`): dihitung dari seluruh
  // baris kas pada lingkup aktif (bukan hanya belanja), sehingga identitas
  // `Saldo Awal + Penerimaan − Pengeluaran = Saldo Akhir` bisa diverifikasi
  // langsung dari angka kartu dan badge Balance di bawahnya.
  const totalDebet = balance.totPen
  const totalKredit = balance.totPeng
  const lastSaldo = balance.saldoAkhirScope
  // Footer tabel Belanja: khusus view belanja (tanpa pajak) agar TOTAL tidak ikut pajak.
  const totalDebetBelanja = filteredItems.reduce((s, i) => s + (i.debet || 0), 0)
  const totalKreditBelanja = filteredItems.reduce((s, i) => s + (i.kredit || 0), 0)
  const lastSaldoBelanja = filteredItems.length > 0 ? filteredItems[filteredItems.length - 1].saldo : 0
  const belanjaMurni = filteredItems.reduce((s, i) => s + (isBarisBelanja(i, isPajak) ? (Number(i.pengeluaran ?? i.kredit) || 0) : 0), 0)

  // ─── Sidebar Helper ───────────────────────────────────────────

  const openSidebar = (transaction, grup = null) => {
    if (!transaction) return
    // Non-PEMBAYARAN (saldo awal, dana BOSP, pergeseran, bunga, pajak):
    // klik MATI TOTAL — tanpa sidebar, tanpa notifikasi.
    if (transaction.tipe !== 'PEMBAYARAN') return
    // Baris/group BELUM terkategori → jangan buka detail (dulu: panel kosong).
    // Non-PEMBAYARAN (saldo/pajak/penerimaan) selalu boleh: detailnya valid.
    const grupBelum = !!grup && !grup.dominan
    const barisBelum = transaction.tipe === 'PEMBAYARAN'
      && !kategoriDenganKoreksi(transaction.kodeRekening, transaction.noBukti, transaction.tanggalISO || transaction.tanggalStr, transaction.row)
    if (grupBelum || barisBelum) {
      toast.info(grupBelum
        ? `Kelompok "${transaction.noBukti || 'tanpa No Bukti'}" belum punya kategori — klik chevron untuk buka rincian, pilih kategori di kolom Tipe, lalu klik lagi.`
        : 'Baris ini belum punya kategori — pilih kategori di kolom Tipe, lalu klik lagi untuk membuka detail.')
      return
    }
    setSidebarTransaction(transaction)
    setSelectedRowKey(transaction.row || 0)
    // Ingat baris terbuka supaya tetap terbuka saat kembali dari halaman lain.
    try { storageHelper.set('bku_sidebar_terbuka', { row: transaction.row ?? null }) } catch { /* abaikan */ }
  }

  const closeSidebar = () => {
    setSidebarTransaction(null)
    try { storageHelper.remove('bku_sidebar_terbuka') } catch { /* abaikan */ }
  }

  const sidebarToast = (msg) => {
    toast.info(msg)
  }

  const handleKategoriChange = (index, item) => {
    const entry = index === '' || index == null ? null : PILIHAN_KATEGORI_UNIK[Number(index)]
    if (!entry) return
    const kategoriSaatIni = kategoriDenganKoreksi(item.kodeRekening, item.noBukti, item.tanggalISO || item.tanggalStr, item.row)
    if (entry.kategori === kategoriSaatIni?.kategori) return
    // Langsung simpan tanpa modal: cakupan grup (No Bukti + kode lengkap +
    // tanggal sama). Baris tanpa triple lengkap jatuh ke satu baris saja.
    let scope = 'grup'
    let cocok = items.filter((row) => cocokKoreksiGrup(row, item))
    if (cocok.length === 0) {
      scope = 'baris'
      cocok = [item]
    }
    if (!simpanKoreksi(
      item.kodeRekening,
      { ...entry, row: item.row },
      item.noBukti,
      item.tanggalISO || item.tanggalStr,
      scope,
    )) {
      toast.error('Kategori gagal disimpan. Periksa ruang penyimpanan browser.')
      return
    }
    setItems((current) => [...current])
    const labelBaru = LABEL_KATEGORI[entry.kategori] || entry.label || entry.kategori
    toast.success(cocok.length > 1
      ? `Kategori ${labelBaru} diterapkan ke ${cocok.length} baris`
      : `Kategori ${labelBaru} diterapkan`)
  }

  // Hapus satu baris BKU (spjjf `deleteDraftRow`): keluarkan dari daftar,
  // hitung ulang ringkasan, lalu tulis balik ke penyimpanan.
  const hapusBaris = (item, event) => {
    event?.stopPropagation()
    if (!requireWrite(toast)) return
    const sisa = items.filter((t) => t !== item)
    setItems(sisa)
    const stored = storageHelper.get('bku_data', null)
    if (stored) {
      storageHelper.set('bku_data', { ...stored, transactions: sisa, summary: recalcSummary(sisa) })
    }
    if (sidebarTransaction && sidebarTransaction === item) closeSidebar()
    toast.success(`Baris ${item.noBukti || item.tanggalStr || ''} dihapus dari BKU`)
  }

  // Update field tertentu pada transaksi (misal: jenisPajak) → sync state + localStorage
  const updateTransaction = (row, patch) => {
    setItems((prev) => {
      const next = prev.map((t) => (t.row === row ? { ...t, ...patch } : t))
      const stored = storageHelper.get('bku_data', null)
      if (stored) {
        storageHelper.set('bku_data', { ...stored, transactions: next })
      }
      return next
    })
  }

  // T2 — satu baris BKU (dipakai baris tunggal maupun anggota grup saat expand)
  // Baris non-PEMBAYARAN: detail nonaktif — ditandai gembok + aria-disabled (P0-3).
  const renderBaris = (item, idx) => {
    const badge = TYPE_BADGES[item.tipe] || TYPE_BADGES.LAINNYA
    const rowKey = item.row || idx
    const isSelected = selectedRowKey === rowKey
    const bisaBuka = item.tipe === 'PEMBAYARAN'
    return (
      <tr
        key={`${item.row}-${idx}`}
        onClick={bisaBuka ? () => openSidebar(item) : undefined}
        title={bisaBuka ? undefined : 'Baris referensi — detail tidak tersedia'}
        aria-disabled={!bisaBuka}
        className={`transition-colors duration-150 group border-l-2 ${
          bisaBuka ? 'cursor-pointer' : 'cursor-default opacity-60'
        } ${
          isSelected
            ? 'bg-primary-fixed/30 border-primary shadow-sm'
            : 'border-transparent'
        }`}
      >
        <td className="px-3 py-3 text-slate-400 text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1">
            {!bisaBuka && <span className="material-symbols-outlined text-sm" aria-hidden="true">lock</span>}
            {String(idx + 1).padStart(2, '0')}
          </span>
        </td>
        <td className="px-3 py-3 whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate" title={item.tanggalStr}>{item.tanggalStr}</td>
        <td className="px-3 py-3 text-[12px] leading-snug" title={item.uraian}>
          <span className="text-slate-800 dark:text-slate-100 font-medium">{item.uraian}</span>
          {item.kodeKegiatan && (() => {
            const namaKeg = getNamaKegiatan(item.kodeKegiatan)
            return namaKeg !== (item.kodeKegiatan?.replace(/\.$/, '')) ? (
              <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[220px]" title={namaKeg}>
                {namaKeg}
              </div>
            ) : null
          })()}
        </td>
        <td className="px-3 py-3 font-mono text-[10px] text-slate-400 truncate" title={item.noBukti || '-'}>
          {item.noBukti || '-'}
        </td>
        <td className="px-3 py-3 font-mono text-[10px] text-slate-400 truncate" title={item.kodeRekening || '-'}>
          {item.kodeRekening || '-'}
        </td>
        <td className="px-3 py-3 min-w-[172px]">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
            {badge.label}
          </span>
          {(() => {
            if (item.tipe !== 'PEMBAYARAN') return null;
            const kat = kategoriDenganKoreksi(item.kodeRekening, item.noBukti, item.tanggalISO || item.tanggalStr, item.row)
            return (
              <KategoriPicker
                value={kat?.kategori || ''}
                options={PILIHAN_KATEGORI_UNIK}
                ariaLabel={`Kategori transaksi ${item.uraian || item.noBukti || 'transaksi'}`}
                onChange={(entryIndex) => handleKategoriChange(entryIndex, item)}
              />
            )
          })()}
        </td>
        <td className="px-3 py-3 text-right font-medium text-[12px] tabular-nums text-slate-500 dark:text-slate-400 truncate" title={fmt(item.debet)}>
          {item.debet > 0 ? fmt(item.debet) : <span className="text-slate-300">-</span>}
        </td>
        <td className="px-3 py-3 text-right font-medium text-[12px] tabular-nums text-slate-700 dark:text-slate-200 truncate" title={fmt(item.kredit)}>
          {item.kredit > 0 ? fmt(item.kredit) : <span className="text-slate-300">-</span>}
        </td>
        <td className="px-3 py-3 text-right font-bold text-[12px] tabular-nums text-slate-900 dark:text-white truncate" title={fmt(item.saldo)}>
          {fmt(item.saldo)}
        </td>
        <td className="px-2 py-3 text-center">
          <button
            type="button"
            onClick={(event) => hapusBaris(item, event)}
            title="Hapus baris"
            aria-label={`Hapus baris ${item.noBukti || item.tanggalStr || idx + 1}`}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 dark:text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">delete</span>
          </button>
        </td>
      </tr>
    )
  }

  // ─── Render ───────────────────────────────────────────────────

  return (
    <div className="flex flex-col min-h-screen bg-slate-100/80 dark:bg-slate-950">
      <Topbar title="Kas & Dokumen" subtitle="Kelola kas BKU dan dokumen LPJ, Kelengkapan, Pajak dari baris belanja" />

      <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 flex-1 max-w-[1400px] mx-auto w-full">
        {/* ── UPLOAD SURFACE progresif — konsep sama seperti Data Sekolah/Guru/
            Tendik: hero saat kosong, Source Strip tipis saat terisi (klik =
            buka form PDF + Excel lagi), progress inline saat memproses. ── */}
        <div id="bku-upload-area">
          <UploadSurface
            key={items.length}
            id="bku-file-input"
            loading={isUploading}
            loadingText="Memproses..."
            filled={items.length > 0}
            filledLabel="Data BKU tersimpan"
            fileName={sumberBku.file}
            uploadedAt={sumberBku.at}
            count={items.length}
            onFiles={(files) => handleFileUpload({ target: { files } })}
            form={(
              <div className="grid gap-4 lg:grid-cols-2 items-stretch">
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-transparent p-6 shadow-sm flex flex-col">
                  <BKUUploadPdf
                    recalcSummary={recalcSummary}
                    onSelesai={() => loadFromStorage(true)}
                  />
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-transparent p-6 shadow-sm flex flex-col">
                  <div className="flex flex-wrap items-center justify-center gap-2 mb-4" aria-hidden="true">
                    <span className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                      Sumber: ARKAS Excel
                    </span>
                  </div>
                  <div className="flex-1 flex flex-col">
                    <UploadDropzone
                      id="bku-file-input"
                      icon="table_view"
                      title="Upload File BKU Excel"
                      description="File Excel dari ARKAS — transaksi akan langsung terisi otomatis"
                      formatHint="Format: .xlsx atau .xls"
                      accept=".xlsx,.xls"
                      loading={isUploading}
                      loadingText="Memproses..."
                      actionText="Pilih File Excel BKU"
                      onFiles={(files) => handleFileUpload({ target: { files } })}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
            )}
          />
        </div>

        {/* ── Sekolah Info Card (setelah upload) ── */}
        {uploadedInfo && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-transparent p-6 shadow-sm">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-2xl">school</span>
                </div>
                <div>
                  <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                    {uploadedInfo.header?.nama_sekolah || 'SD NEGERI ...'}
                  </h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    NPSN: {uploadedInfo.header?.npsn || '-'} | Tahun: {uploadedInfo.header?.tahunAnggaran || '-'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {uploadedInfo.header?.alamat || ''}
                    {uploadedInfo.header?.kabupaten ? `, ${uploadedInfo.header.kabupaten}` : ''}
                    {uploadedInfo.header?.provinsi ? `, ${uploadedInfo.header.provinsi}` : ''}
                  </p>
                </div>
              </div>
              <div className="text-right text-[11px] leading-relaxed tabular-nums shrink-0">
                {(() => {
                  const bln = [...(availableMonths || [])].sort((a, b) => a - b)
                  const thn = uploadedInfo.header?.tahunAnggaran || ''
                  const periode = bln.length
                    ? `${MONTH_NAMES[bln[0] - 1]} – ${MONTH_NAMES[bln[bln.length - 1] - 1]}${thn ? ` ${thn}` : ''}`
                    : '-'
                  const upd = sumberBku.at
                    ? new Date(sumberBku.at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
                    : '-'
                  const baris = [
                    ['Periode data', periode],
                    ['Update terakhir', upd],
                  ]
                  return baris.map(([label, nilai]) => (
                    <p key={label} className="text-slate-500 dark:text-slate-400">
                      {label} <span className="font-semibold text-slate-800 dark:text-slate-100">{nilai}</span>
                    </p>
                  ))
                })()}
                {/* Badge status kas (spjjf `bku-hdr-balance-badge`) */}
                <p className="mt-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  {items.length} transaksi
                </p>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${
                    bulanAktif && bulanAktif.status === 'unworked'
                      ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                      : balance.isKlop
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300'
                        : 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">
                    {bulanAktif && bulanAktif.status === 'unworked' ? 'schedule' : balance.isKlop ? 'check_circle' : 'warning'}
                  </span>
                  {bulanAktif && bulanAktif.status === 'unworked'
                    ? `${bulanAktif.namaBulan}: Belum Dikerjakan`
                    : balance.isKlop ? 'Balance / Klop' : 'Selisih Saldo'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ── Summary Cards — minimalis premium: putih netral + saldo navy ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-transparent p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">Total Penerimaan</span>
              <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-slate-500 dark:text-slate-300 text-lg" aria-hidden="true">account_balance</span>
              </span>
            </div>
            <h3 className="text-[22px] leading-none font-bold text-slate-900 dark:text-white tabular-nums">Rp {fmt(totalDebet)}</h3>
            {uploadedInfo && (
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5 tabular-nums">
                {balance.penCnt} transaksi penerimaan
                {filterBulan !== 'Semua' && balance.saldoAwalScope > 0 && (
                  <span> • Saldo Awal Rp {fmt(balance.saldoAwalScope)}</span>
                )}
              </p>
            )}
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-transparent p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">Total Pengeluaran</span>
              <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-slate-500 dark:text-slate-300 text-lg" aria-hidden="true">payments</span>
              </span>
            </div>
            <h3 className="text-[22px] leading-none font-bold text-slate-900 dark:text-white tabular-nums">Rp {fmt(totalKredit)}</h3>
            {uploadedInfo && (
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5 tabular-nums">
                {balance.pengCnt} transaksi pengeluaran
              </p>
            )}
          </div>
          <div className="saldo-hero bg-slate-900 rounded-2xl p-5 shadow-sm relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/5 rounded-full pointer-events-none" aria-hidden="true" />
            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/60">Saldo Akhir</span>
                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-white/80 text-lg" aria-hidden="true">wallet</span>
                </span>
              </div>
              <h3 className="text-[22px] leading-none font-bold text-white tabular-nums">Rp {fmt(lastSaldo)}</h3>
              <p className="text-xs text-white/60 mt-1.5">
                Filter: {filterBulan === 'Semua' ? `Semua Bulan (${tahunAktif})` : MONTH_NAMES[parseInt(filterBulan) - 1]}
                {bulanAktif && bulanAktif.status === 'unworked' ? ' • Belum Dikerjakan' : ''}
              </p>
            </div>
          </div>
        </div>

        {/* ── Tracker 12 Bulan (fitur spjjf `bku-12months-panel`) ── */}
        {uploadedInfo && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-transparent p-4 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">calendar_month</span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Cakupan BKU {tahunAktif}</h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Ringkasan status bulan">
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300 text-[11px] font-bold">
                  <span className="material-symbols-outlined text-sm align-[-3px] mr-1" aria-hidden="true">check_circle</span>
                  {breakdown.filter(m => m.status === 'done').length} Bulan Belanja
                </span>
                {breakdown.some(m => m.status === 'nihil') && (
                  <span className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 dark:bg-sky-500/15 dark:border-sky-500/40 dark:text-sky-300 text-[11px] font-bold">
                    <span className="material-symbols-outlined text-sm align-[-3px] mr-1" aria-hidden="true">remove_circle</span>
                    {breakdown.filter(m => m.status === 'nihil').length} Bulan Nihil
                  </span>
                )}
                {breakdown.some(m => m.status === 'unworked') ? (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300 text-[11px] font-bold">
                    <span className="material-symbols-outlined text-sm align-[-3px] mr-1" aria-hidden="true">schedule</span>
                    {breakdown.filter(m => m.status === 'unworked').length} Belum Dikerjakan
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 dark:bg-blue-500/15 dark:border-blue-500/40 dark:text-blue-300 text-[11px] font-bold">
                    <span className="material-symbols-outlined text-sm align-[-3px] mr-1" aria-hidden="true">award</span>
                    Lengkap 12 Bulan
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12 gap-2">
              {breakdown.map((m) => {
                const aktif = filterBulan === String(m.bulan)
                if (m.status === 'done') {
                  return (
                    <button
                      key={m.monthKey}
                      type="button"
                      onClick={() => setFilterBulan(String(m.bulan))}
                      aria-pressed={aktif}
                      className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between min-w-0 ${
                        aktif
                          ? 'bg-primary text-white border-primary shadow-md ring-2 ring-primary/25'
                          : 'bg-emerald-50/60 hover:bg-emerald-50 border-emerald-200 text-slate-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-extrabold text-xs ${aktif ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{m.shortBulan}</span>
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${aktif ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200'}`}>
                          {m.bnuCount} BNU
                        </span>
                      </div>
                      <div className={`mt-1.5 text-[10px] font-bold truncate ${aktif ? 'text-blue-100' : 'text-emerald-700 dark:text-emerald-300'}`}>
                        Rp {fmt(m.belanja)}
                      </div>
                      <div className={`text-[9px] ${aktif ? 'text-blue-200' : 'text-slate-400'}`}>{m.belanjaCount} rincian</div>
                    </button>
                  )
                }
                if (m.status === 'nihil') {
                  return (
                    <button
                      key={m.monthKey}
                      type="button"
                      onClick={() => setFilterBulan(String(m.bulan))}
                      aria-pressed={aktif}
                      className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between min-w-0 ${
                        aktif
                          ? 'bg-primary text-white border-primary shadow-md ring-2 ring-primary/25'
                          : 'bg-sky-50/60 hover:bg-sky-50 border-sky-200 text-slate-700 dark:bg-sky-500/10 dark:border-sky-500/30 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-extrabold text-xs ${aktif ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{m.shortBulan}</span>
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold ${aktif ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-800 dark:bg-sky-500/25 dark:text-sky-200'}`}>
                          Nihil
                        </span>
                      </div>
                      <div className={`mt-1.5 text-[10px] font-bold truncate ${aktif ? 'text-blue-100' : 'text-sky-700 dark:text-sky-300'}`}>Rp 0</div>
                      <div className={`text-[9px] ${aktif ? 'text-blue-200' : 'text-slate-400'}`}>Mutasi Kas ({m.ledgerCount})</div>
                    </button>
                  )
                }
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => setFilterBulan(String(m.bulan))}
                    aria-pressed={aktif}
                    className={`p-2.5 rounded-xl border-2 border-dashed text-left transition flex flex-col justify-between min-w-0 ${
                      aktif
                        ? 'bg-amber-600 text-white border-amber-700 shadow-md ring-2 ring-amber-200'
                        : 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-300 text-amber-950 dark:bg-amber-500/10 dark:border-amber-500/40 dark:text-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-extrabold text-xs">{m.shortBulan}</span>
                      <span className="material-symbols-outlined text-[10px]" aria-hidden="true">schedule</span>
                    </div>
                    <div className={`mt-1.5 text-[9px] font-extrabold uppercase tracking-tight ${aktif ? 'text-white' : 'text-amber-800 dark:text-amber-300'}`}>
                      Belum Dikerjakan
                    </div>
                    <div className={`text-[9px] truncate ${aktif ? 'text-amber-100' : 'text-amber-700 dark:text-amber-400'}`}>
                      Sisa: Rp {fmt(m.endSaldo)}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ── Banner bulan belum dikerjakan (spjjf `bku-unworked-month-banner`) ── */}
        {uploadedInfo && bulanAktif && bulanAktif.status === 'unworked' && (() => {
          const sudahDikerjakan = breakdown.filter(m => m.status === 'done' || m.status === 'nihil')
          const terakhir = sudahDikerjakan.length > 0 ? sudahDikerjakan[sudahDikerjakan.length - 1] : null
          return (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-amber-950 dark:bg-amber-500/10 dark:border-amber-500/40 dark:text-amber-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-amber-200/80 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200 flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
                  <span className="material-symbols-outlined">calendar_month</span>
                </span>
                <div>
                  <div className="font-extrabold text-xs sm:text-sm">BKU Bulan {bulanAktif.namaBulan} {tahunAktif} Belum Dikerjakan di ARKAS</div>
                  <p className="text-[11px] mt-0.5">
                    File BKU yang diunggah baru mencakup transaksi sampai{' '}
                    <strong>{terakhir ? terakhir.namaBulan : 'bulan sebelumnya'} {tahunAktif}</strong>. Sisa Saldo Kas BOSP yang dibawa ke bulan{' '}
                    <strong>{bulanAktif.namaBulan} {tahunAktif}</strong> adalah <strong className="underline">Rp {fmt(bulanAktif.endSaldo)}</strong>.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {terakhir && (
                  <button
                    type="button"
                    onClick={() => setFilterBulan(String(terakhir.bulan))}
                    className="px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold transition"
                  >
                    Lihat {terakhir.namaBulan}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFilterBulan('Semua')}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition dark:bg-white/10 dark:text-amber-100"
                >
                  Semua Bulan
                </button>
              </div>
            </div>
          )
        })()}

        {/* ── Tab Belanja / Pajak — segmented control minimalis ── */}
        <div className="flex gap-1 rounded-2xl bg-slate-100 dark:bg-white/5 p-1" role="tablist" aria-label="Tab BKU">
          <button
            role="tab"
            aria-selected={activeTab === 'belanja'}
            onClick={() => setActiveTab('belanja')}
            className={`flex-1 px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'belanja'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            Belanja <span className="tabular-nums">({itemsBelanja.length})</span>
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'pajak'}
            onClick={() => setActiveTab('pajak')}
            className={`flex-1 px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'pajak'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Pajak <span className="tabular-nums">({itemsPajakAll.length})</span>
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'buku'}
            onClick={() => setActiveTab('buku')}
            className={`flex-1 px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'buku'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Buku Pembantu
          </button>
        </div>

        {/* ── Reference Table ── */}
        {activeTab === 'buku' ? (
        <BukuPembantuPanel />
        ) : activeTab === 'pajak' ? (
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="p-lg border-b border-outline-variant flex flex-wrap items-center justify-between gap-md bg-surface-container-low">
            <div>
              <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface">
                Pajak
                <span className="text-text-low text-label-md font-normal ml-2">
                  ({pajakItems.length} transaksi pungut/setor)
                </span>
              </h4>
              <p className="text-text-low text-sm">
                Kode billing / NTPN dibuat di Coretax — pembayaran disetor via Coretax DJP.
              </p>
            </div>
            <div className="flex items-center gap-md flex-wrap">
              {availableMonths.length > 0 && (
                <select
                  className="bg-surface border border-outline-variant rounded-lg px-md py-2 text-label-md outline-none"
                  value={filterBulanPajak}
                  onChange={(e) => setFilterBulanPajak(e.target.value)}
                  aria-label="Filter bulan pajak"
                >
                  <option value="Semua">Semua Bulan</option>
                  {availableMonths.map(m => (
                    <option key={m} value={m}>{MONTH_NAMES[m - 1]}</option>
                  ))}
                </select>
              )}
              <select
                className="bg-surface border border-outline-variant rounded-lg px-md py-2 text-label-md outline-none"
                value={sortPajak}
                onChange={(e) => setSortPajak(e.target.value)}
                aria-label="Urutkan pajak"
              >
                <option value="tanggal-asc">Tanggal ↑</option>
                <option value="tanggal-desc">Tanggal ↓</option>
                <option value="nominal-desc">Nominal terbesar</option>
                <option value="nominal-asc">Nominal terkecil</option>
              </select>
              <a
                href={CORETAX_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-lg py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-all text-label-md font-medium"
              >
                Bayar via Coretax
                <span className="material-symbols-outlined text-lg">open_in_new</span>
              </a>
            </div>
          </div>

          {itemsPajakAll.length === 0 ? (
            <div className="p-xl text-center">
              <span className="material-symbols-outlined text-5xl text-outline mb-4 block">receipt_long</span>
              <p className="text-text-low">Belum ada transaksi pajak (Pungut / Setor). Upload file BKU untuk memulai.</p>
            </div>
          ) : pajakItems.length === 0 ? (
            <div className="p-xl text-center">
              <span className="material-symbols-outlined text-5xl text-outline mb-4 block">search_off</span>
              <p className="text-text-low">Tidak ada transaksi pajak pada bulan ini.</p>
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-left table-fixed">
                <thead className="bg-surface-container text-on-surface-variant uppercase tracking-wider">
                  <tr>
                    <th className="px-2 py-2 font-bold text-[10px] w-[3%]">No</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[10%]">Tanggal</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[24%]">Uraian</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[8%]">No. Bukti</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[9%]">Kategori</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[9%]">Jenis Pajak</th>
                    <th className="px-2 py-2 font-bold text-[10px] text-right w-[11%]">Pungut (Rp)</th>
                    <th className="px-2 py-2 font-bold text-[10px] text-right w-[11%]">Setor (Rp)</th>
                    <th className="px-2 py-2 font-bold text-[10px] text-right w-[11%]">Nominal (Rp)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {pajakItems.map((item, idx) => {
                    const badge = pajakBadge(item)
                    const isPungut = badge === TYPE_BADGES.PUNGUT_PPH
                    const pungut = isPungut ? (item.pengeluaran || item.kredit || item.penerimaan || item.debet || 0) : 0
                    const setor = !isPungut ? (item.pengeluaran || item.kredit || item.penerimaan || item.debet || 0) : 0
                    const nominal = nominalPajak(item)
                    const isSelected = selectedRowKey === (item.row || idx)
                    // Pungut → mini sidebar Coretax. Pembayaran lain → sidebar penuh.
                    // Non-pembayaran → mati total.
                    const miniPajak = isPungut
                    const barisBisaDibuka = item.tipe === 'PEMBAYARAN' && !isPungut
                    return (
                      <tr
                        key={`${item.row}-${idx}`}
                        onClick={miniPajak ? () => setSidebarPajakMini(item) : barisBisaDibuka ? () => openSidebar(item) : undefined}
                        title={miniPajak ? 'Buka pembayaran pajak (Coretax)' : item.tipe !== 'PEMBAYARAN' ? 'Baris referensi — detail tidak tersedia' : isPungut ? 'Pungut pajak — detail di panel Coretax' : undefined}
                        aria-disabled={!miniPajak && !barisBisaDibuka}
                        className={`transition-all duration-150 border-l-2 ${(miniPajak || barisBisaDibuka) ? 'cursor-pointer' : 'cursor-default opacity-60'} ${isPungut ? 'border-transparent' : `${isSelected ? 'bg-primary-fixed/30 border-primary shadow-sm' : 'border-transparent'}`}`}
                      >
                        <td className="px-2 py-2 text-text-low text-[11px]">
                          <span className="inline-flex items-center gap-1">
                            {!miniPajak && !barisBisaDibuka && <span className="material-symbols-outlined text-sm" aria-hidden="true">lock</span>}
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-[11px] font-medium" title={item.tanggalStr}>{item.tanggalStr}</td>
                        <td className="px-2 py-2 text-[11px]" title={item.uraian}>
                          <span className="text-text-high">{item.uraian}</span>
                        </td>
                        <td className="px-2 py-2 font-mono text-[10px] text-text-low" title={item.noBukti || '-'}>{item.noBukti || '-'}</td>
                        <td className="px-2 py-2">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-medium ${badge.bg}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          {deteksiJenisPajak(item.uraian) || '-'}
                        </td>
                        <td className="px-2 py-2 text-right text-[11px] font-medium" title={fmt(pungut)}>{pungut > 0 ? fmt(pungut) : '-'}</td>
                        <td className="px-2 py-2 text-right text-[11px] font-medium" title={fmt(setor)}>{setor > 0 ? fmt(setor) : '-'}</td>
                        <td className="px-2 py-2 text-right font-bold text-[11px]" title={fmt(nominal)}>{fmt(nominal)}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-surface-container-low font-bold">
                  <tr>
                    <td className="px-2 py-2" colSpan="7">
                      <span className="text-text-high text-[11px]">TOTAL PAJAK</span>
                      <span className="text-text-low text-[9px] ml-1">({pajakItems.length} transaksi)</span>
                    </td>
                    <td className="px-2 py-2 text-right text-primary font-bold text-[12px]">{fmt(totalPajak)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
        ) : (
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="p-lg border-b border-outline-variant flex flex-wrap items-center justify-between gap-md bg-surface-container-low">
            <div>
              <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface">
                Referensi BKU
                {uploadedInfo && (
                  <span className="text-text-low text-label-md font-normal ml-2">
                    ({filteredItems.length} transaksi belanja)
                  </span>
                )}
              </h4>
              <p className="text-text-low text-sm">
                {uploadedInfo
                  ? `Data dari ${uploadedInfo.header?.nama_sekolah || 'file'}` +
                    ((uploadedInfo.riwayatImporPdf || []).length
                      ? ` · ${uploadedInfo.riwayatImporPdf.map((r) => r.label).join(', ')}`
                      : '')
                  : 'Upload file Excel untuk melihat data BKU'}
              </p>
            </div>
            <div className="flex items-center gap-md">
              {/* Month filter — label menyandera status bulan (spjjf) */}
              {uploadedInfo && (
                <select
                  className="bg-surface border border-outline-variant rounded-lg px-md py-2 text-label-md outline-none"
                  value={filterBulan}
                  onChange={(e) => setFilterBulan(e.target.value)}
                  aria-label="Filter bulan BKU"
                >
                  {opsiBulan.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              )}

              {/* Action buttons */}
              {items.length > 0 && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleRefresh}
                    title="Muat ulang data tersimpan"
                  >
                    <span className="material-symbols-outlined text-lg">refresh</span>
                    Refresh
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      if (!requireWrite(toast)) return
                      storageHelper.remove('bku_data')
                      setItems([])
                      setUploadedInfo(null)
                      setAvailableMonths([])
                      setFilterBulan('Semua')
                      setFilterBulanPajak('Semua')
                      closeSidebar()
                      toast.info('Data BKU berhasil dihapus')
                    }}
                  >
                    <span className="material-symbols-outlined text-lg">delete_forever</span>
                    Hapus Data
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* ── Toolbar fitur spjjf: pencarian lintas kolom, filter kategori,
              Smart BNU ON/OFF, Buka/Lipat Semua ── */}
          {items.length > 0 && (
            <div className="px-lg py-3 border-b border-outline-variant bg-surface-container-low/60 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <span className="material-symbols-outlined text-base text-text-low absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">search</span>
                <input
                  type="search"
                  value={pencarian}
                  onChange={(e) => setPencarian(e.target.value)}
                  placeholder="Cari No Bukti, uraian, kode, nominal…"
                  aria-label="Cari baris BKU lintas kolom"
                  className="w-full bg-surface border border-outline-variant rounded-lg pl-8 pr-9 py-2 text-label-md outline-none focus:border-primary"
                />
                {pencarian && (
                  <button
                    type="button"
                    onClick={() => setPencarian('')}
                    aria-label="Reset pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-text-low hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">close</span>
                  </button>
                )}
              </div>

              <select
                className="bg-surface border border-outline-variant rounded-lg px-3 py-2 text-label-md outline-none"
                value={filterKategori}
                onChange={(e) => setFilterKategori(e.target.value)}
                aria-label="Filter kategori"
              >
                <option value="all">Semua Kategori</option>
                {PILIHAN_KATEGORI_UNIK.map((entry) => (
                  <option key={entry.kategori} value={entry.kategori}>
                    {LABEL_KATEGORI[entry.kategori] || entry.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSmartBnu((v) => !v)}
                aria-pressed={smartBnu}
                title="Smart BNU: kelompokkan baris dengan No Bukti yang sama"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition ${
                  smartBnu
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-surface border-outline-variant text-text-low hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">layers</span>
                Smart BNU: {smartBnu ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={toggleSemuaGrup}
                disabled={kunciGrupBisaDibuka.length === 0}
                title={kunciGrupBisaDibuka.length === 0 ? 'Tidak ada kelompok untuk dibuka' : undefined}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface text-text-low hover:text-on-surface text-xs font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  {semuaTerbuka ? 'unfold_less' : 'unfold_more'}
                </span>
                {semuaTerbuka ? 'Lipat Semua' : 'Buka Semua'}
              </button>

              <button
                type="button"
                onClick={() => setSebarBuka(true)}
                title="Lihat ke mana kategori BKU dipetakan — tanpa menyalin data"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface text-text-low hover:text-on-surface text-xs font-bold transition"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">hub</span>
                Sebar ke Modul
              </button>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-bold ${
                  adaFilter
                    ? 'bg-primary/10 border-primary/30 text-primary'
                    : 'bg-surface border-outline-variant text-text-low'
                }`}
                role="status"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  {adaFilter ? 'filter_alt' : 'list_ul'}
                </span>
                {adaFilter
                  ? `Menampilkan ${filteredItems.length} dari ${baseItems.length} baris`
                  : `${filteredItems.length} baris tampil`}
              </span>
            </div>
          )}

          {items.length > 0 && (
            <p className="flex items-center gap-2 px-lg py-2 text-[11px] text-text-low bg-surface-container-low/60 border-b border-outline-variant">
              <span className="material-symbols-outlined text-base" aria-hidden="true">touch_app</span>
              Klik baris belanja untuk detail
              <span aria-hidden="true">·</span>
              <span className="material-symbols-outlined text-base" aria-hidden="true">lock</span>
              Baris bergembok adalah referensi — tidak membuka detail
            </p>
          )}

          {items.length === 0 ? (
            <div className="p-xl text-center">
              <span className="material-symbols-outlined text-5xl text-outline mb-4 block" aria-hidden="true">table_rows</span>
              <p className="font-bold text-slate-800 dark:text-slate-100">Belum ada data BKU</p>
              <p className="text-text-low text-sm mt-1">Upload file Excel dari ARKAS untuk memulai. Data tersimpan di perangkat Anda.</p>
              <button
                type="button"
                onClick={() => document.getElementById('bku-upload-area')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="mt-4 inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl text-sm font-bold bg-primary text-white hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">upload_file</span>
                Upload BKU
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            /* Hasil kosong: bedakan penyebabnya (spjjf `renderDraftsTable`) */
            <div className={`p-xl text-center ${bulanAktif && bulanAktif.status === 'unworked' ? 'bg-amber-50/50 dark:bg-amber-500/10' : ''}`}>
              {adaFilter ? (
                <>
                  <span className="material-symbols-outlined text-5xl text-outline mb-4 block" aria-hidden="true">search_off</span>
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    Tidak ditemukan baris BKU
                    {adaPencarian && <> untuk kata kunci <span className="text-primary">“{pencarian.trim()}”</span></>}
                    {filterKategori !== 'all' && <> pada kategori <span className="text-primary">{LABEL_KATEGORI[filterKategori] || filterKategori}</span></>}
                  </p>
                  <p className="text-text-low text-sm mt-1">
                    Menampilkan 0 dari {baseItems.length} baris pada {filterBulan === 'Semua' ? `Semua Bulan (${tahunAktif})` : MONTH_NAMES[parseInt(filterBulan) - 1]}.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setPencarian(''); setFilterKategori('all') }}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl text-sm font-bold bg-primary text-white hover:bg-primary-hover transition-colors"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">filter_alt_off</span>
                    Reset Pencarian &amp; Filter
                  </button>
                </>
              ) : bulanAktif && bulanAktif.status === 'unworked' ? (
                <>
                  <span className="material-symbols-outlined text-5xl text-amber-600 dark:text-amber-400 mb-4 block" aria-hidden="true">schedule</span>
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    Bulan {bulanAktif.namaBulan} {tahunAktif} belum dikerjakan di file BKU
                  </p>
                  <p className="text-amber-800/80 dark:text-amber-300/80 text-sm mt-1 tabular-nums">
                    Sisa Saldo Kas BOSP: <span className="font-bold">Rp {fmt(bulanAktif.endSaldo)}</span>
                  </p>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-5xl text-outline mb-4 block" aria-hidden="true">table_rows</span>
                  <p className="text-text-low">Tidak ada baris belanja pada filter ini.</p>
                </>
              )}
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-left table-fixed">
                <thead className="sticky top-0 z-10 backdrop-blur-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface) 88%, transparent)' }}>
                  <tr className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant w-[3%]">No</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant w-[11%]">Tanggal</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant w-[23%]">Uraian</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant w-[9%]">No. Bukti</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant w-[10%]">Kode</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant w-[14%]">Tipe</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant text-right w-[10%]">Debet</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant text-right w-[10%]">Kredit</th>
                    <th className="px-3 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant text-right w-[10%]">Saldo</th>
                    <th className="px-2 pt-4 pb-3 font-semibold text-[10px] uppercase tracking-[0.14em] text-on-surface-variant text-center w-[5%]">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                  {(() => {
                    let nomor = 0
                    const keluar = []
                    for (const grup of tampilGrup) {
                      if (grup.rows.length < 2) {
                        keluar.push(renderBaris(grup.rows[0], nomor++, ''))
                      } else {
                        const dibuka = !!grupExpand[grup.key]
                        // Header group non-PEMBAYARAN: klik mati total.
                        const grupBisaDibuka = grup.rows[0]?.tipe === 'PEMBAYARAN'
                        keluar.push(
                          <tr
                            key={`g-${grup.key}`}
                            onClick={grupBisaDibuka ? () => openSidebar(grup.rows[0], grup) : undefined}
                            title={!grupBisaDibuka
                              ? 'Kelompok referensi — detail tidak tersedia'
                              : grup.dominan
                                ? `Buka detail transaksi kelompok${(grup.kodeList || []).length ? ` — Kode: ${(grup.kodeList || []).join(', ')}` : ''}`
                                : 'Kelompok ini belum punya kategori — pilih kategori di kolom Tipe terlebih dahulu'}
                            aria-disabled={!grupBisaDibuka}
                            className={`${grupBisaDibuka ? 'cursor-pointer' : 'cursor-default opacity-60'} bg-surface-container-low`}
                          >
                            <td colSpan="10" className="px-3 py-2.5">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  aria-label={`${dibuka ? 'Tutup' : 'Lihat'} rincian kelompok ${grup.noBukti}`}
                                  onClick={(event) => { event.stopPropagation(); toggleGrup(grup.key) }}
                                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-transparent shadow-sm hover:border-primary/40 hover:text-primary"
                                >
                                  <span className="material-symbols-outlined text-base text-primary">{dibuka ? 'expand_more' : 'chevron_right'}</span>
                                </button>
                                <span className="font-mono font-bold text-[12px] text-slate-900 dark:text-white tabular-nums inline-flex items-center gap-1">
                                  {!grupBisaDibuka && <span className="material-symbols-outlined text-sm" aria-hidden="true">lock</span>}
                                  {grup.noBukti}
                                </span>
                                {/* Kategori per kelompok (spjjf: select di header grup) —
                                    picker premium ASIK; perubahan menyebar ke seluruh grup */}
                                {grup.rows[0]?.tipe === 'PEMBAYARAN' ? (
                                  <span onClick={(event) => event.stopPropagation()}>
                                    <KategoriPicker
                                      value={
                                        grup.dominan?.kategori ||
                                        (kategoriDenganKoreksi(
                                          grup.rows[0].kodeRekening,
                                          grup.rows[0].noBukti,
                                          grup.rows[0].tanggalISO || grup.rows[0].tanggalStr,
                                          grup.rows[0].row,
                                        )?.kategori || '')
                                      }
                                      options={PILIHAN_KATEGORI_UNIK}
                                      ariaLabel={`Kategori kelompok ${grup.noBukti}`}
                                      onChange={(entryIndex) => handleKategoriChange(entryIndex, grup.rows[0])}
                                    />
                                  </span>
                                ) : grup.dominan ? (
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${WARNA_KATEGORI[grup.dominan.kategori]?.pill || 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 border-transparent'}`}>
                                    <span className={`h-1 w-1 rounded-full ${WARNA_KATEGORI[grup.dominan.kategori]?.dot || 'bg-slate-300'}`} aria-hidden="true" />
                                    {KATEGORI_BADGE_LABEL[grup.dominan.kategori] || grup.dominan.kategori}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                                    <span className="h-1 w-1 rounded-full bg-slate-300" aria-hidden="true" />
                                    Belum dipetakan
                                  </span>
                                )}
                                <span className="text-[11px] text-slate-400 tabular-nums">{grup.rows.length} rincian · Rp {fmt(grup.total)}</span>
                              </div>
                            </td>
                          </tr>
                        )
                        if (dibuka) {
                          for (const item of grup.rows) keluar.push(renderBaris(item, nomor++))
                        }
                      }
                    }
                    return keluar
                  })()}
                </tbody>
                <tfoot className="bg-surface-container-low font-bold">
                  <tr>
                    <td className="px-3 py-3" colSpan="6">
                      <span className="text-slate-900 dark:text-white text-[11px] font-bold tracking-wide">TOTAL</span>
                      <span className="text-slate-400 text-[10px] ml-2 tabular-nums">
                        ({tampilGrup.length} grup · {filteredItems.length} rincian)
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-[10px] ml-3 tabular-nums">
                        Belanja Murni: <span className="font-bold text-slate-800 dark:text-slate-100">Rp {fmt(belanjaMurni)}</span>
                      </span>
                      <span
                        className={`ml-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-extrabold ${
                          balance.isKlop
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300'
                            : 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[11px]" aria-hidden="true">
                          {balance.isKlop ? 'check_circle' : 'warning'}
                        </span>
                        {balance.isKlop ? 'LUNAS' : `Selisih Rp ${fmt(balance.selisih)}`}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-500 dark:text-slate-400 font-semibold text-[11px] tabular-nums">{fmt(totalDebetBelanja)}</td>
                    <td className="px-3 py-3 text-right text-slate-700 dark:text-slate-200 font-semibold text-[11px] tabular-nums">{fmt(totalKreditBelanja)}</td>
                    <td className="px-3 py-3 text-right text-primary font-bold text-[13px] tabular-nums">{fmt(lastSaldoBelanja)}</td>
                    <td className="px-2 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
        )}
      </div>

      {/* ── Premium BKU Sidebar (anti-blank: crash render jadi kartu aman).
          Portal ke body (seperti mini pajak): wrapper rute memakai
          animate-fade-in fill-forwards yang menyisakan transform → tanpa
          portal, panel fixed nempel ke dokumen, bukan viewport. ── */}
      {sidebarTransaction && createPortal(
        <ErrorBoundary
          key={sidebarTransaction.row}
          onTutup={closeSidebar}
          fallbackJudul="Detail transaksi tidak dapat ditampilkan"
          fallbackPesan="Terjadi galat saat membuka baris ini. Data BKU aman — tutup panel dan coba baris lain, atau muat ulang."
        >
          <BKUSidebar
            transaction={sidebarTransaction}
            allTransactions={items}
            onClose={closeSidebar}
            onNavigate={(tx) => {
              if (!tx) return
              setSidebarTransaction(tx)
              setSelectedRowKey(tx.row || 0)
              try { storageHelper.set('bku_sidebar_terbuka', { row: tx.row ?? null }) } catch { /* abaikan */ }
            }}
            showToast={sidebarToast}
            onUpdateTransaction={updateTransaction}
            onOpenMamin={(tx) => {
              toast.info('Dokumen khusus Mamin: ' + (tx.uraian || ''))
            }}
          />
        </ErrorBoundary>,
        document.body,
      )}

      {/* ── Mini Sidebar Pajak Pungut → tombol Coretax (portal: lepas dari
          ancestor ber-transform agar fixed selalu relatif viewport) ── */}
      {sidebarPajakMini && createPortal(
        <ErrorBoundary
          key={`pajak-${sidebarPajakMini.row}`}
          onTutup={() => setSidebarPajakMini(null)}
          fallbackJudul="Panel pajak tidak dapat ditampilkan"
          fallbackPesan="Tutup panel dan coba baris lain."
        >
          <BKUSidebarPajakMini
            transaction={sidebarPajakMini}
            onClose={() => setSidebarPajakMini(null)}
          />
        </ErrorBoundary>,
        document.body,
      )}

      {/* ── Sebar ke Modul — jembatan kategori ASIK (baca-saja, tanpa
          menyalin data; modul lain membaca `bku_data` langsung) ── */}
      {sebarBuka && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sebar-judul"
          onClick={() => setSebarBuka(false)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 id="sebar-judul" className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">hub</span>
                  Sebar ke Modul
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Jembatan kategori: menampilkan ke mana tiap kategori dipetakan.
                  Data tidak disalin — modul lain membaca BKU secara langsung.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSebarBuka(false)}
                aria-label="Tutup panel Sebar ke Modul"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-white/10 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="p-5 space-y-2">
              {barisSebar.length === 0 ? (
                <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-6">
                  Belum ada kategori terpetakan pada lingkup ini.
                </p>
              ) : (
                <>
                  <p className="text-[11px] text-slate-400 uppercase tracking-[0.12em] font-bold">
                    {filterBulan === 'Semua' ? `Semua Bulan (${tahunAktif})` : MONTH_NAMES[parseInt(filterBulan) - 1]} · {filteredItems.length} baris
                  </p>
                  {barisSebar.map((row) => (
                    <div
                      key={row.kategori}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-white/5 px-3 py-2.5"
                    >
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 ${WARNA_KATEGORI[row.kategori]?.pill || 'bg-slate-100 border-slate-200 text-slate-600'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${WARNA_KATEGORI[row.kategori]?.dot || 'bg-slate-300'}`} aria-hidden="true" />
                        {row.label}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{hitungSebar[row.kategori]} baris</span>
                      <span className="material-symbols-outlined text-base text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true">arrow_forward</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                          {row.tujuan?.route ? (ROUTE_LABEL[row.tujuan.route] || row.tujuan.route) : 'Belum dipetakan'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {row.tujuan?.route
                            ? `/dashboard/${row.tujuan.route}` + (row.tujuan.menu ? ` · menu ${String(row.tujuan.menu).replace(/_/g, ' ')}` : '')
                            : 'Pilih kategori lain di kolom Tipe'}
                        </p>
                      </div>
                      {row.tujuan?.route && (
                        <button
                          type="button"
                          onClick={() => { setSebarBuka(false); navigate(`/dashboard/${row.tujuan.route}`) }}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-[11px] font-bold hover:bg-primary-hover transition-colors"
                        >
                          Buka
                          <span className="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
                        </button>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSebarBuka(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

    </div>
  )
}
