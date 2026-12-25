import { useMemo, useState } from 'react'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const fmtRp = (value) => `Rp ${(Number(value) || 0).toLocaleString('id-ID')}`
const fmtCompact = (value) => {
  const n = Number(value) || 0
  if (n >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`
  if (n >= 1_000) return `Rp ${(n / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} rb`
  return fmtRp(n)
}

function monthParts(monthKey) {
  const [year, month] = String(monthKey || '').split('-')
  const monthNo = Number(month)
  return { year, monthNo, short: MONTHS[monthNo - 1] || String(monthKey || ''), full: `${MONTH_NAMES[monthNo - 1] || month} ${year}` }
}

function categoryLabel(value) {
  const labels = {
    spj: 'Belanja Barang/Jasa (SPJ)', konsumsi: 'Konsumsi & Rapat', honor: 'Honor',
    tukang: 'Upah/Tukang', ekskul: 'Ekstrakurikuler', kuota: 'Kuota Internet', transpor: 'Transpor & Perjalanan Dinas',
  }
  return labels[String(value || '').toLowerCase()] || String(value || 'Belanja lainnya').replaceAll('_', ' ')
}

export default function BkuAnalyticsPanel({ state, activeMonth = 'all', onMonthChange = () => {}, onNavigate = () => {} }) {
  const [mode, setMode] = useState('bulan')
  const ledger = state?.bkuLedger ?? []
  const drafts = state?.drafts ?? []
  const transactions = state?.transactions ?? []

  const data = useMemo(() => {
    const years = [...new Set([...ledger, ...drafts].map((row) => String(row.bulanKey || '').slice(0, 4)).filter(Boolean))].sort()
    const selectedYear = years.includes(String(activeMonth).slice(0, 4)) ? String(activeMonth).slice(0, 4) : (years.at(-1) || String(new Date().getFullYear()))
    const yearLedger = ledger.filter((row) => String(row.bulanKey || '').startsWith(`${selectedYear}-`))
    const yearDrafts = drafts.filter((row) => String(row.bulanKey || '').startsWith(`${selectedYear}-`))
    const monthly = MONTHS.map((short, index) => {
      const monthKey = `${selectedYear}-${String(index + 1).padStart(2, '0')}`
      const rows = yearLedger.filter((row) => row.bulanKey === monthKey && row.rowType === 'belanja')
      const sum = rows.reduce((total, row) => total + (Number(row.pengeluaran) || 0), 0)
      const fallbackDrafts = yearDrafts.filter((row) => row.bulanKey === monthKey)
      const total = rows.length ? sum : fallbackDrafts.reduce((value, row) => value + (Number(row.jumlah) || 0), 0)
      return { monthKey, short, full: `${MONTH_NAMES[index]} ${selectedYear}`, total, count: rows.length || fallbackDrafts.length }
    })
    const hasLedgerExpense = yearLedger.some((row) => row.rowType === 'belanja' && Number(row.pengeluaran) > 0)
    const yearRows = hasLedgerExpense ? yearLedger.filter((row) => row.rowType === 'belanja' && Number(row.pengeluaran) > 0) : yearDrafts
    const categoryTotals = new Map()
    yearRows.forEach((row) => {
      const category = categoryLabel(row.kategori)
      categoryTotals.set(category, (categoryTotals.get(category) || 0) + (Number(row.pengeluaran ?? row.jumlah) || 0))
    })
    const categories = [...categoryTotals.entries()].map(([label, total]) => ({ label, total })).sort((a, b) => b.total - a.total)
    const totalExpense = monthly.reduce((sum, month) => sum + month.total, 0)
    const archiveMonths = monthly.filter((month) => month.total > 0).length
    const documentCount = transactions.filter((tx) => String(tx.bulanKey || '').startsWith(`${selectedYear}-`)).length
      + drafts.filter((draft) => String(draft.bulanKey || '').startsWith(`${selectedYear}-`)).length
    return { selectedYear, years, monthly, categories, totalExpense, archiveMonths, average: archiveMonths ? Math.round(totalExpense / archiveMonths) : 0, documentCount }
  }, [ledger, drafts, transactions, activeMonth])

  const chooseMonth = (monthKey) => {
    onMonthChange(monthKey)
    onNavigate('bku')
  }

  const maxMonth = Math.max(1, ...data.monthly.map((month) => month.total))
  const maxCategory = Math.max(1, ...data.categories.map((category) => category.total))
  const hasMonthlyData = data.monthly.some((month) => month.total > 0)
  const hasCategoryData = data.categories.some((category) => category.total > 0)

  return (
    <section className="glass-surface rounded-2xl overflow-hidden" aria-labelledby="bku-analytics-heading">
      <header className="px-5 py-4 border-b border-slate-100 dark:border-white/10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="bku-analytics-heading" className="text-base font-bold text-slate-900 dark:text-white">Analitik Realisasi BKU</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Klik batang bulan untuk melihat transaksi pada bulan tersebut</p>
          </div>
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-white/10 gap-1" role="tablist" aria-label="Tampilan analitik BKU">
            <button type="button" role="tab" aria-selected={mode === 'bulan'} onClick={() => setMode('bulan')} className={`px-3 py-1.5 rounded-md text-[11px] transition ${mode === 'bulan' ? 'bg-primary text-white font-bold' : 'text-slate-600 dark:text-slate-300 font-semibold'}`}>Per Bulan</button>
            <button type="button" role="tab" aria-selected={mode === 'kategori'} onClick={() => setMode('kategori')} className={`px-3 py-1.5 rounded-md text-[11px] transition ${mode === 'kategori' ? 'bg-primary text-white font-bold' : 'text-slate-600 dark:text-slate-300 font-semibold'}`}>Per Kategori</button>
          </div>
        </div>
      </header>

      <div className="p-4 sm:p-5">
        {mode === 'bulan' ? (
          hasMonthlyData ? (
            <div className="overflow-x-auto rounded-xl bg-white/70 dark:bg-slate-900/40 border border-slate-200/80 dark:border-white/10 px-3 sm:px-4 pt-5 pb-3">
              <div className="relative min-w-[540px] h-[190px] flex items-end justify-between gap-2">
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-2 bottom-8 flex flex-col justify-between">
                  {[0, 1, 2].map((tick) => <div key={tick} className="border-t border-dashed border-slate-200 dark:border-slate-700" />)}
                </div>
                {data.monthly.map((month) => {
                  const selected = activeMonth === month.monthKey
                  const height = month.total > 0 ? Math.max(10, Math.round((month.total / maxMonth) * 128)) : 4
                  return (
                    <button key={month.monthKey} type="button" onClick={() => chooseMonth(month.monthKey)} title={`${month.full}: ${fmtRp(month.total)} (${month.count} baris)`} aria-label={`Buka BKU ${month.full}, ${fmtRp(month.total)}, ${month.count} baris`} className="relative z-10 flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5 rounded-lg hover:bg-blue-50/60 dark:hover:bg-blue-500/5 transition">
                      <span className={`text-[9px] sm:text-[10px] font-semibold tabular-nums truncate max-w-full ${selected ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}>{month.total > 0 ? fmtCompact(month.total) : ''}</span>
                      <span className={`w-full max-w-8 rounded-t-md transition-all ${month.total === 0 ? 'bg-slate-200 dark:bg-slate-700' : selected ? 'bg-emerald-600' : month.total >= maxMonth * 0.65 ? 'bg-primary' : 'bg-blue-300 dark:bg-blue-700'}`} style={{ height }} />
                      <span className={`text-[11px] font-bold ${selected ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'}`}>{month.short}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center">
              <span className="material-symbols-outlined text-3xl text-slate-400" aria-hidden="true">bar_chart</span>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-1">Belum ada data realisasi bulanan</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Impor BKU untuk melihat analitik belanja per bulan.</p>
              <button type="button" onClick={() => onNavigate('bku')} className="mt-3 text-xs font-semibold text-primary hover:underline">Buka menu BKU</button>
            </div>
          )
        ) : (
          hasCategoryData ? (
            <div className="space-y-4 py-1">
              {data.categories.map((category, index) => {
                const share = data.totalExpense ? Math.round((category.total / data.totalExpense) * 100) : 0
                const width = category.total > 0 ? Math.max(8, Math.round((category.total / maxCategory) * 100)) : 0
                return (
                  <div key={category.label} className="w-full text-left">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-100">{category.label}</span>
                      <span className="flex items-center gap-2 tabular-nums"><span className="text-[10px] font-semibold text-slate-500">{share}%</span><span className="font-extrabold text-slate-900 dark:text-white">{fmtRp(category.total)}</span></span>
                    </div>
                    <div className="w-full h-6 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-white/10 rounded-lg overflow-hidden p-0.5">
                      <div className="h-full bg-primary rounded-md flex items-center justify-end pr-2 text-[10px] font-bold text-white transition-all" style={{ width: `${width}%`, transitionDelay: `${index * 45}ms` }}>{share}%</div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">Belum ada kategori belanja untuk dianalisis.</div>
          )
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 mt-4 border-t border-slate-100 dark:border-white/10">
          <Metric label="Total Belanja BKU" value={fmtRp(data.totalExpense)} hint="Pengeluaran BKU" />
          <Metric label="Cakupan Arsip" value={`${data.archiveMonths} Bulan`} hint={`Tahun ${data.selectedYear}`} />
          <Metric label="Rata-rata Bulanan" value={fmtRp(data.average)} hint="Per bulan aktif" />
          <Metric label="Total Dokumen SPJ" value={`${data.documentCount} Paket`} hint="Transaksi & draft BKU" />
        </div>
      </div>
    </section>
  )
}

function Metric({ label, value, hint }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-white/10 px-3 py-2.5 min-w-0">
      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{label}</div>
      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums truncate mt-0.5" title={value}>{value}</div>
      <div className="text-[10px] text-slate-400 truncate">{hint}</div>
    </div>
  )
}
