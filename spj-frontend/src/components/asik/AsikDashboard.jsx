// ASIK Dashboard (`spjjf` 5-blok + my-app + Bukti Fisik). ASIK glass premium; read-only `computeDashboardKpi`. Non-breaking; tidak mengubah asik-core.
import React, { useState } from 'react'
import { computeDashboardKpi } from '../../asik-core/index'

const MODULE_LABEL = { spj: 'SPJ', konsumsi: 'Konsumsi', honor: 'Honor', transpor: 'Transpor', pendukung: 'Pendukung', profil: 'Profil' }

export function AsikDashboard({
  state,
  activeMonth = 'all',
  months = [],
  onMonthChange = () => {},
  showHero = true,
  onNavigate = () => {},
  onCommandPalette = () => {},
  onBackup = () => {},
  onRestore = () => {},
  onReset = () => {},
  compact = false,
}) {
  const [detailOpen, setDetailOpen] = useState(false)
  const k = computeDashboardKpi(state, activeMonth)
  const nav = (m) => onNavigate(m)

  // Strip kontrol padat (dipakai saat hero besar disembunyikan — mis. di DashboardHome)
  const controlStrip = (
    <div className="spj-card asik-glass p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#eff6ff] text-[#0d5da6] border border-[#0d5da6]/15 text-[10.5px] font-extrabold">{k.rkasLabel}</span>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-[10.5px] font-bold">ASIK • Administrasi Bukti Fisik</span>
          <select
            aria-label="Cakupan bulan"
            value={activeMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="text-[11px] font-bold px-2 py-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-200"
          >
            <option value="all">Semua Bulan</option>
            {months.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold ${k.health.kasKlop ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'}`}>Kas &amp; BA: {k.health.kasKlop ? 'Klop' : 'Cek'}</span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-[10.5px] font-bold">Pajak &amp; NTPN {k.health.pajakSynced ? 'Tersinkron' : 'Cek'}</span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-[10.5px] font-bold">Bukti Fisik {k.buktiFisik.kelengkapanPct}%</span>
          <button onClick={onCommandPalette} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white dark:bg-white/15 text-[10.5px] font-bold">Cari Cepat <kbd className="px-1 rounded bg-white/20 ml-1">Ctrl K</kbd></button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => nav('bku')} className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-extrabold shadow-sm">Impor BKU ARKAS</button>
        <button onClick={() => nav('pendukung')} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold">Audit BNU</button>
        <button onClick={onBackup} className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold">Backup</button>
        <button onClick={onRestore} className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold">Restore</button>
        <button onClick={onReset} className="px-3 py-2.5 rounded-xl border border-red-200 text-red-600 dark:border-red-500/30 text-xs">Reset</button>
      </div>
      {!compact && (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {[['spj', k.mini.spj], ['konsumsi', k.mini.konsumsi], ['honor', k.mini.honor], ['transpor', k.mini.transpor]].map(([key, m]) => (
          <button key={key} onClick={() => nav(key)} className="text-left bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200/70 dark:border-white/10 rounded-2xl px-4 py-3">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{MODULE_LABEL[key] ?? key}</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white">{m.val}</div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400">{m.sub}</div>
          </button>
        ))}
      </div>
      )}
    </div>
  )

  return (
    <section id="mod-dashboard" className="asik-dashboard space-y-5">
      {!showHero && controlStrip}

      {/* BLOK 1 HERO — ASIK glass premium */}
      {showHero && (
      <div className="relative overflow-hidden rounded-[22px] p-5 sm:p-6 text-white border border-white/10 bg-gradient-to-br from-[#0a4d8c] via-[#0d5da6] to-[#083666] shadow-[0_14px_34px_-10px_rgba(7,52,99,0.42)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-wider uppercase">
              <span className="px-2.5 py-0.5 rounded-full bg-white/12 border border-white/15">{k.rkasLabel} • {k.schoolName}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-950/25 border border-white/15">ASIK</span>
            </div>
            <h1 className="text-lg sm:text-[22px] font-extrabold tracking-tight mt-2">{k.appName} — Administrasi Bukti Fisik</h1>
            <p className="text-xs mt-1 max-w-2xl opacity-90">{k.appSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => nav('spj')} className="px-4 py-2.5 rounded-xl bg-white text-[#0d5da6] text-xs font-extrabold">Impor BKU ARKAS</button>
            <button onClick={() => nav('pendukung')} className="px-3.5 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-bold">Audit BNU</button>
            <button onClick={onBackup} className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs font-bold">Backup</button>
            <button onClick={onRestore} className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs font-bold">Restore</button>
            <button onClick={onReset} className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs">Reset</button>
          </div>
        </div>
        <div className="mt-4 pt-3.5 border-t border-white/12 flex flex-wrap justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-400/15 border border-emerald-300/30">Kas & BA: {k.health.kasKlop ? 'Klop' : 'Cek'}</span>
            <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">Pajak & NTPN {k.health.pajakSynced ? 'Tersinkron' : 'Cek'}</span>
            <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">Cakupan: {k.health.cakupan}</span>
            <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15">Bukti Fisik {k.buktiFisik.kelengkapanPct}%</span>
          </div>
          <button onClick={onCommandPalette} className="px-2.5 py-1 rounded-lg bg-slate-950/25 border border-white/15">Cari Cepat BNU/Dokumen <kbd className="px-1.5 rounded bg-white/15">Ctrl K</kbd></button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-4">
          {[['spj', k.mini.spj], ['konsumsi', k.mini.konsumsi], ['honor', k.mini.honor], ['transpor', k.mini.transpor]].map(([key, m]) => (
            <button key={key} onClick={() => nav(key)} className="text-left bg-white/[0.12] hover:bg-white/[0.19] border border-white/20 rounded-2xl px-4 py-3.5">
              <div className="text-[11px] opacity-80">{key}</div><div className="text-lg font-extrabold">{m.val}</div><div className="text-[10.5px] opacity-80">{m.sub}</div>
            </button>
          ))}
        </div>
      </div>
      )}

      {compact && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDetailOpen((v) => !v)}
            aria-expanded={detailOpen}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white/70 dark:bg-white/5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">{detailOpen ? 'expand_less' : 'expand_more'}</span>
            {detailOpen ? 'Sembunyikan detail analitik ASIK' : 'Lihat detail analitik & tindak lanjut ASIK'}
          </button>
        </div>
      )}
      <div className={compact && !detailOpen ? 'hidden' : 'space-y-5'}>
      {/* BLOK 2 — 4 KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {k.kpi.map(c => (
          <article key={c.key} onClick={() => nav(c.module)} className="spj-card asik-glass p-4 cursor-pointer">
            <header className="flex justify-between"><span className="text-xs font-bold">{c.label}</span><span className="px-2.5 py-0.5 rounded-full bg-[#eff6ff] text-[#0d5da6] text-[10px] font-extrabold">{c.badge}</span></header>
            <div className="text-xl font-extrabold mt-2">{c.value}</div><div className="text-[11px] text-slate-500 flex justify-between"><span>{c.sub}</span><span>{c.pct}%</span></div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2"><div className="h-full bg-gradient-to-r from-[#0d5da6] to-[#2c82f6] rounded-full" style={{ width: `${c.pct}%` }} /></div>
          </article>
        ))}
      </div>

      {/* BLOK 3 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <article className="xl:col-span-8 spj-card asik-glass p-5">
          <h3 className="text-[15px] font-extrabold">Analitik Realisasi BKU</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
            <div className="rounded-xl bg-[#eff6ff]/80 px-3 py-2.5 text-center"><div className="text-[10.5px] font-bold">Total BKU</div><div className="font-extrabold">Rp {k.analitik.totalBku.toLocaleString('id-ID')}</div></div>
            <div className="rounded-xl bg-[#ecfdf5]/80 px-3 py-2.5 text-center"><div className="text-[10.5px] font-bold">Arsip</div><div className="font-extrabold">{k.analitik.bulanTersimpan} Bulan</div></div>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center"><div className="text-[10.5px] font-bold">Rata-rata</div><div className="font-extrabold">Rp {k.analitik.rataRataPerBulan.toLocaleString('id-ID')}</div></div>
            <div className="rounded-xl bg-[#fffbeb]/90 px-3 py-2.5 text-center"><div className="text-[10.5px] font-bold">Dokumen</div><div className="font-extrabold">{k.analitik.totalPaketSpj} Paket</div></div>
          </div>
        </article>
        <article className="xl:col-span-4 spj-card asik-glass p-5"><h3 className="text-[15px] font-extrabold">Aktivitas BKU Terbaru</h3><ul className="mt-2 space-y-1">{k.aktivitas.slice(0,5).map(a => <li key={a.id} className="text-[11px]">{a.label} — {a.sub}</li>)}</ul></article>
      </div>

      {/* BLOK 4 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <article className="xl:col-span-7 spj-card asik-glass p-5"><h3 className="text-[15px] font-extrabold">Aksi Cepat Operator</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">{k.aksiCepat.map(a => <button key={a.no} onClick={() => nav(a.module)} className="rounded-2xl p-4 border text-left"><div className="text-[10px] uppercase font-extrabold">{a.no}</div><div className="font-extrabold">{a.title}</div><div className="text-[11px] text-slate-500">{a.desc}</div></button>)}</div></article>
        <article className="xl:col-span-5 spj-card asik-glass p-5"><h3 className="text-[15px] font-extrabold">Kategori Pengeluaran Terbesar</h3><ul className="mt-2">{k.kategoriTerbesar.map(c => <li key={c.kategori} className="text-[11px] flex justify-between"><span>{c.kategori}</span><span>Rp {c.total.toLocaleString('id-ID')}</span></li>)}</ul></article>
      </div>

      {/* BLOK 5 Tindak Lanjut & Kelengkapan */}
      <article className="spj-card asik-glass p-5">
        <div className="flex justify-between mb-4"><h3 className="text-[15px] font-extrabold">Tindak Lanjut & Kelengkapan SPJ/LPJ + Bukti Fisik</h3><span className="px-3 py-1 rounded-full bg-[#ecfdf5] text-[#107c41] text-[11px] font-bold">{k.pendingTotal} Item Aktif</span></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">{k.tindakLanjut.map(t => <div key={t.no} className="rounded-2xl p-4 border"><div className="font-extrabold">{t.no}. {t.title}</div><div className="text-xs text-slate-500">{t.desc}</div><div className="text-[11px] mt-1">{t.pending}</div></div>)}</div>
        <div className="mt-3 text-[11px] text-slate-500">Bukti Fisik kelengkapan {k.buktiFisik.kelengkapanPct}% • kurang {k.buktiFisik.kurang} • Audit BNU {k.buktiFisik.auditBnu} • NTPN {k.buktiFisik.pajakNtpn} • 12 BOSP • fiscal {k.fiscalYears.join(',')}</div>
      </article>
      </div>
    </section>
  )
}

export default AsikDashboard
