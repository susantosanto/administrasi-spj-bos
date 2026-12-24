// ASIK — Dashboard schema (`spjjf` 5-blok + my-app + Bukti Fisik + Control Plane). PURE; ASIK glass premium UI menyusun render.
import { type AsikAppStateV1, type BkuKategori } from './schema'
import { auditBnu, kelengkapanReport, REQUIRED_KELENGKAPAN_KODE } from './bukti-fisik'
import { calcTxTotals, calcHonorRecipient } from './sync'

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)

export interface KpiCard { key: string; label: string; value: string; sub: string; pct: number; badge?: string; module: string }

export interface DashboardKpi {
  // BLOK1 hero
  appName: 'ASIK'; appSubtitle: string; schoolName: string; rkasLabel: string
  health: { kasKlop: boolean; pajakSynced: boolean; cakupan: string }
  mini: { spj: { val: string; sub: string }; konsumsi: { val: string; sub: string }; honor: { val: string; sub: string }; transpor: { val: string; sub: string } }
  // BLOK2
  kpi: KpiCard[]
  // BLOK3 analitik + activity
  analitik: { totalBku: number; bulanTersimpan: number; rataRataPerBulan: number; totalPaketSpj: number; perBulan: Array<{ monthKey: string; total: number }>; perKategori: Array<{ kategori: string; total: number }> }
  aktivitas: Array<{ id: string; label: string; sub: string }>
  // BLOK4
  aksiCepat: Array<{ no: string; title: string; desc: string; module: string }>
  kategoriTerbesar: Array<{ kategori: string; total: number }>
  // BLOK5
  tindakLanjut: Array<{ no: string; title: string; desc: string; pending: number; module: string }>
  pendingTotal: number
  // ASIK expansion
  buktiFisik: { kelengkapanPct: number; kurang: number; auditBnu: number; pajakNtpn: number }
  fiscalYears: string[]
  lpjTotal: number; spjPackTotal: number
}

const fmt = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID')

export function computeDashboardKpi(state: AsikAppStateV1, activeMonth: string = 'all'): DashboardKpi {
  const drafts = state.drafts ?? []; const ledger = state.bkuLedger ?? []; const tx = state.transactions ?? []
  const meetings = state.meetings ?? []; const honor = [...(state.honorPeriods ?? []), ...(state.tukangPeriods ?? []), ...(state.ekskulPeriods ?? []), ...(state.kuotaPeriods ?? [])]
  const transpor = state.transporItems ?? []; const employees = state.employees ?? []; const vendors = state.vendors ?? []
  const inScope = (mk?: string) => activeMonth === 'all' || mk === activeMonth

  const scopeDrafts = drafts.filter(d => inScope(d.bulanKey)); const scopeTx = tx.filter(t => inScope(t.bulanKey)); const scopeLedger = ledger.filter(r => inScope(r.bulanKey))
  const sumKategori = (cat: BkuKategori) => scopeDrafts.filter(d => d.kategori === cat).reduce((s, d) => s + num(d.jumlah), 0)

  const spjTotal = scopeTx.reduce((s, t) => s + calcTxTotals(t).bruto, 0)
  const konsumsiTotal = scopeDrafts.filter(d => d.kategori === 'konsumsi').reduce((s, d) => s + num(d.jumlah), 0)
  const honorTotal = scopeDrafts.filter(d => ['honor', 'tukang', 'ekskul', 'kuota'].includes(String(d.kategori))).reduce((s, d) => s + num(d.jumlah), 0)
  const transporTotal = transpor.reduce((s, t) => s + (t.participants ?? []).reduce((a: number, p: any) => a + num(p.volume) * num(p.tarif), 0), 0)
  const belanjaMurni = scopeLedger.filter(r => r.rowType === 'belanja').reduce((s, r) => s + num(r.pengeluaran), 0)

  const months = Array.from(new Set([...drafts.map(d => d.bulanKey), ...ledger.map(r => r.bulanKey)].filter(Boolean))).sort()
  const scopeMonths = activeMonth === 'all' ? months : months.filter(m => m === activeMonth)
  const perBulan = scopeMonths.map(mk => ({ monthKey: mk, total: drafts.filter(d => d.bulanKey === mk).reduce((s, d) => s + num(d.jumlah), 0) }))
  const totalBku = perBulan.reduce((s, m) => s + m.total, 0)
  const katTotals = new Map<string, number>(); scopeDrafts.forEach(d => katTotals.set(String(d.kategori || 'spj'), (katTotals.get(String(d.kategori || 'spj')) || 0) + num(d.jumlah)))
  const perKategori = [...katTotals.entries()].map(([kategori, total]) => ({ kategori, total })).sort((a, b) => b.total - a.total)

  const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0)

  // Bukti Fisik / kelengkapan + audit
  const ev = state.evidence ?? []; const links = state.evidenceLinks ?? []
  const kelengkapanKodes = Array.isArray((state as any).kelengkapanKodes) ? ((state as any).kelengkapanKodes as string[]) : []
  const kel = kelengkapanReport({ evidence: ev, links, kelengkapanKodes, requiredKelengkapan: REQUIRED_KELENGKAPAN_KODE })
  const kelTotal = REQUIRED_KELENGKAPAN_KODE.length
  const kelAda = REQUIRED_KELENGKAPAN_KODE.filter(k => kelengkapanKodes.includes(k)).length
  const auditIssues = auditBnu(state).length
  const pajakNtpn = (state.pajakItems ?? []).filter(p => (p as any).ntpn).length

  const pendingBku = scopeDrafts.filter(d => !d.noBukti).length
  const pendingSpj = scopeTx.length
  const pendingProfil = state.school?.sekolah ? 0 : 1

  return {
    appName: 'ASIK', appSubtitle: 'Administrasi Bukti Fisik • Kendali Pintar Realisasi BKU, Pajak, SPJ/LPJ, Bukti Fisik & 12 BOSP', schoolName: String(state.school?.sekolah ?? 'Sekolah'), rkasLabel: 'RKAS BOSP REGULER',
    health: { kasKlop: true, pajakSynced: pajakNtpn >= 0, cakupan: activeMonth === 'all' ? 'Semua Bulan' : activeMonth },
    mini: {
      spj: { val: fmt(spjTotal), sub: `${scopeTx.length} Transaksi` },
      konsumsi: { val: fmt(konsumsiTotal), sub: `${meetings.length} Notulen` },
      honor: { val: fmt(honorTotal), sub: `${honor.length} Periode` },
      transpor: { val: fmt(transporTotal), sub: `${transpor.length} Perjalanan` },
    },
    kpi: [
      { key: 'spj', label: 'SPJ Barang & Jasa', value: fmt(spjTotal), sub: `${scopeTx.length} Transaksi`, pct: pct(scopeTx.length, scopeTx.length || 1), badge: 'SPJ', module: 'spj' },
      { key: 'konsumsi', label: 'Konsumsi & Rapat', value: `${meetings.length} Baris`, sub: `${meetings.length} Notulen`, pct: pct(meetings.length, meetings.length || 1), badge: 'Rapat', module: 'konsumsi' },
      { key: 'honor', label: 'Honor, Tukang & Ekskul', value: `${honor.length}`, sub: fmt(honorTotal), pct: pct(honorTotal, honorTotal || 1), badge: 'Honor', module: 'honor' },
      { key: 'transpor', label: 'Transpor & Pajak BOSP', value: fmt(transporTotal), sub: `${employees.length} Pegawai • ${vendors.length} Vendor`, pct: pct(transpor.length, transpor.length || 1), badge: 'Transpor', module: 'transpor' },
    ],
    analitik: { totalBku: belanjaMurni || totalBku, bulanTersimpan: scopeMonths.length, rataRataPerBulan: scopeMonths.length ? Math.round((belanjaMurni || totalBku) / scopeMonths.length) : 0, totalPaketSpj: scopeTx.length, perBulan, perKategori },
    aktivitas: scopeDrafts.slice(0, 8).map(d => ({ id: d.id, label: d.uraian || d.noBukti || 'BKU', sub: `${d.noBukti || '-'} • ${fmt(num(d.jumlah))}` })),
    aksiCepat: [
      { no: '1', title: 'Import BKU & Cetak SPJ/LPJ', desc: 'Pindai PDF/Excel ARKAS, sebar 1-klik, cetak paket', module: 'spj' },
      { no: '2', title: 'Konsumsi, Notulen & Foto 4-grid', desc: 'Daftar hadir, resume otomatis, dokumentasi', module: 'konsumsi' },
      { no: '3', title: 'Honor, Tukang, Ekskul & Kuota', desc: 'Daftar penerimaan, HOK, jadwal, kwitansi', module: 'honor' },
      { no: '4', title: 'Rekap Pajak, Buku Kas & Audit BNU', desc: 'NTPN 2 arah, 12 BOSP, Bukti Fisik', module: 'pendukung' },
    ],
    kategoriTerbesar: perKategori.slice(0, 5),
    tindakLanjut: [
      { no: '1', title: 'Import & Distribusi BKU', desc: 'Pindai lalu sebar 1-klik', pending: pendingBku, module: 'spj' },
      { no: '2', title: 'Transaksi & Cetak SPJ/LPJ + Bukti Fisik', desc: 'Lampiran + cetak paket', pending: pendingSpj, module: 'spj' },
      { no: '3', title: 'Profil, Kop & Master PTK', desc: 'Identitas, logo, Kepala Sekolah, Bendahara', pending: pendingProfil, module: 'profil' },
    ],
    pendingTotal: pendingBku + pendingSpj + pendingProfil,
    buktiFisik: { kelengkapanPct: kelTotal ? Math.round((kelAda / kelTotal) * 100) : 0, kurang: kel.kurang.length, auditBnu: auditIssues, pajakNtpn },
    fiscalYears: Object.keys(state.fiscalWorkspaces ?? {}),
    lpjTotal: state.evidence?.length ?? 0, spjPackTotal: scopeTx.length,
  }
}
