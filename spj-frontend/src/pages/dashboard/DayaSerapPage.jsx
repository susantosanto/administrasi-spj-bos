// ASIK — Halaman Daya Serap 12 Komponen Juknis BOSP (port alur spjjf modul rkas12,
// render ASIK glass premium). Data: storageHelper `asik_rkas12` + drafts dari liveState;
// analytics & dokumen di-render builder asik-core (rkas12.ts).
import { useMemo, useState } from 'react'
import storageHelper from '../../utils/storageHelper'
import Topbar from '../../components/layout/Topbar'
import { useToast } from '../../components/ui/Toast'
import AsikDocPreview from '../../components/asik/AsikDocPreview'
import { printDocHtml } from '../../utils/printDoc'
import { buildLiveAsikState } from '../../asik-app/liveState'
import { loadRkas12, saveRkas12 } from '../../asik-app/modulStore'
import {
  getDefaultRkas12State,
  sanitizeRkas12State,
  getRkas12Analytics,
  computeJuknisChecks,
  buildRkas12DocHtml,
  fmtPctId,
} from '../../asik-core/rkas12'
import { fmtRp } from '../../asik-core/spjPrint'

const FIELD = 'px-3 py-2 text-xs border border-slate-200 dark:border-transparent rounded-lg outline-none focus:border-primary bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100'

function Kpi({ label, value, sub, tone = 'default' }) {
  const toneCls = tone === 'ok'
    ? 'text-emerald-600 dark:text-emerald-400'
    : tone === 'bad'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-900 dark:text-white'
  return (
    <div className="glass-surface rounded-2xl p-4 min-w-0">
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`text-lg font-extrabold mt-1 truncate ${toneCls}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{sub}</div>}
    </div>
  )
}

function MetaInput({ label, value, onChange, type = 'text', placeholder = '' }) {
  return (
    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
      {label}
      <input
        type={type}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1 ${FIELD}`}
      />
    </label>
  )
}

export default function DayaSerapPage() {
  const toast = useToast()
  const st = useMemo(() => buildLiveAsikState(storageHelper), [])
  const [cfg, setCfg] = useState(() => sanitizeRkas12State(loadRkas12(), st.school))

  const update = (patch) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch }
      saveRkas12(next)
      return next
    })
  }

  // spjjf `updateRkas12ItemField` — edit operasi/modal per komponen (sourceLabel jadi manual)
  const updateItem = (kode, field, val) => {
    if (field !== 'operasi' && field !== 'modal') return
    setCfg((prev) => {
      const next = {
        ...prev,
        sourceLabel: 'RKAS Disesuaikan Manual',
        items: prev.items.map((it) =>
          it.kode === kode ? { ...it, [field]: Math.max(0, Math.round(Number(val) || 0)) } : it,
        ),
      }
      saveRkas12(next)
      return next
    })
  }

  const reset = () => {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function'
      && !window.confirm('Kembalikan 12 komponen ke RKAS terverifikasi 2026?')) return
    const next = getDefaultRkas12State()
    setCfg(next)
    saveRkas12(next)
    toast.success('Data RKAS TA 2026 terverifikasi (Rp 162.240.000 / 100,00% Klop) dimuat ulang.')
  }

  const data = useMemo(() => getRkas12Analytics(cfg, st.drafts), [cfg, st])
  const checks = useMemo(() => computeJuknisChecks(data), [data])
  const html = useMemo(() => buildRkas12DocHtml(data, st.school, st.employees), [data, st])

  const klop = data.pagu > 0 && data.diff === 0
  const opPct = data.totalRkas > 0 ? (data.totalOp / data.totalRkas) * 100 : 0
  const modPct = data.totalRkas > 0 ? (data.totalMod / data.totalRkas) * 100 : 0

  return (
    <div className="flex flex-col min-h-screen">
      <Topbar title="Daya Serap 12 Komponen" subtitle="Realisasi RKAS & BKU per komponen Juknis BOSP" />

      <div className="p-lg space-y-lg flex-1">
        {/* ── KPI + mode ── */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <Kpi
            label="Pagu RKAS"
            value={fmtRp(data.pagu)}
            sub={`Total Rencana 12 Komponen: ${fmtRp(data.totalRkas)}`}
          />
          <Kpi
            label="Status Pagu"
            value={klop ? '100,00% KLOP' : `${fmtPctId(data.pctTotal)} (${data.diff === 0 ? '0' : (data.diff > 0 ? '+' : '-') + fmtRp(Math.abs(data.diff))})`}
            sub={`Selisih terhadap Pagu: ${data.diff === 0 ? 'Rp 0' : (data.diff > 0 ? '+' : '-') + fmtRp(Math.abs(data.diff))}`}
            tone={klop ? 'ok' : 'bad'}
          />
          <Kpi
            label="Operasi • Modal"
            value={`${fmtPctId(opPct)} • ${fmtPctId(modPct)}`}
            sub={`Op: ${fmtRp(data.totalOp)} | Mod: ${fmtRp(data.totalMod)}`}
          />
          <Kpi
            label="Realisasi BKU"
            value={fmtRp(data.totalBku)}
            sub={`${fmtPctId(data.bkuPct)} terserap dari Pagu (${data.bku.totalRows} baris BKU)`}
          />
        </div>

        {/* ── Kartu cek juknis ── */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {checks.map((c) => (
            <div
              key={c.key}
              className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${
                c.ok
                  ? 'border-emerald-200 dark:border-emerald-400/25 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                  : 'border-rose-200 dark:border-rose-400/25 bg-rose-50/70 dark:bg-rose-500/10 text-rose-900 dark:text-rose-200'
              }`}
            >
              <span className={`material-symbols-outlined text-base mt-0.5 shrink-0 ${c.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                {c.icon}
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-tight">{c.title}</div>
                <div className="text-xs font-extrabold mt-0.5">{c.value}</div>
                <div className="text-[10px] opacity-85 mt-0.5 leading-snug">{c.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Editor: meta + tabel 12 komponen ── */}
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100 dark:border-white/10">
            <span className="material-symbols-outlined text-primary">donut_small</span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">12 Komponen Juknis BOSP</h2>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{cfg.sourceLabel}</span>

            <div className="ml-auto flex flex-wrap gap-2">
              <div className="flex gap-1 rounded-xl bg-slate-100 dark:bg-white/5 p-1" role="tablist" aria-label="Mode tampilan">
                <button
                  role="tab"
                  aria-selected={cfg.viewMode !== 'bku'}
                  onClick={() => update({ viewMode: 'rkas' })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    cfg.viewMode !== 'bku' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  RKAS
                </button>
                <button
                  role="tab"
                  aria-selected={cfg.viewMode === 'bku'}
                  onClick={() => update({ viewMode: 'bku' })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    cfg.viewMode === 'bku' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  BKU
                </button>
              </div>
              <button onClick={reset} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                Reset 2026
              </button>
              <button
                onClick={() => printDocHtml(html, 'Daya Serap 12 Komponen', { paperSize: st.paperSize })}
                disabled={!html}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 disabled:opacity-40 flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">print</span> Cetak
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3">
            {/* meta dokumen */}
            <div className="flex flex-wrap items-end gap-3">
              <MetaInput label="Pagu BOSP (Rp)" type="number" value={cfg.pagu} onChange={(v) => update({ pagu: Math.max(0, Math.round(Number(v) || 0)) })} />
              <MetaInput label="Tahun" value={cfg.tahun} onChange={(v) => update({ tahun: v })} placeholder="2026" />
              <MetaInput label="Kota TTD" value={cfg.kotaTtd} onChange={(v) => update({ kotaTtd: v })} />
              <MetaInput label="Tgl Dokumen" type="date" value={cfg.tglDok} onChange={(v) => update({ tglDok: v })} />
              <MetaInput label="Tgl Verifikasi" type="date" value={cfg.tglVerif} onChange={(v) => update({ tglVerif: v })} />
              <MetaInput label="Pengawas Bina" value={cfg.pengawasNama} onChange={(v) => update({ pengawasNama: v })} placeholder="Nama pengawas" />
              <MetaInput label="NIP Pengawas" value={cfg.pengawasNip} onChange={(v) => update({ pengawasNip: v })} placeholder="NIP …" />
            </div>

            {/* tabel 12 komponen */}
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-2 py-2 font-bold text-[10px] w-[5%]">Kode</th>
                    <th className="px-3 py-2 font-bold text-[10px]">Uraian</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[11%] text-right">Operasi</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[11%] text-right">Modal</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[12%] text-right">Jumlah RKAS</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[8%] text-right">% Pagu</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[12%] text-right">Realisasi BKU</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[8%] text-right">% BKU</th>
                    <th className="px-2 py-2 font-bold text-[10px] w-[12%] text-right">Sisa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {data.rows.map((row) => (
                    <tr key={row.kode} className="hover:bg-blue-50/40 dark:hover:bg-white/5">
                      <td className="px-2 py-2 text-center font-bold text-slate-800 dark:text-slate-100 text-xs">{row.kode}</td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs">{row.uraian}</div>
                        {row.rincian && <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{row.rincian}</div>}
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number" min="0" step="1000" value={row.operasi}
                          onChange={(e) => updateItem(row.kode, 'operasi', e.target.value)}
                          className={`w-full text-right ${FIELD}`}
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number" min="0" step="1000" value={row.modal}
                          onChange={(e) => updateItem(row.kode, 'modal', e.target.value)}
                          className={`w-full text-right ${FIELD}`}
                        />
                      </td>
                      <td className="px-2 py-2 text-right font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                        {row.jumlahRkas > 0 ? fmtRp(row.jumlahRkas, false) : '-'}
                      </td>
                      <td className="px-2 py-2 text-right font-bold text-[#0d5da6] dark:text-sky-300 text-xs whitespace-nowrap">
                        {fmtPctId(row.pctRkas)}
                      </td>
                      <td className="px-2 py-2 text-right text-xs whitespace-nowrap">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          {row.bkuJumlah > 0 ? fmtRp(row.bkuJumlah, false) : '-'}
                        </div>
                        {row.bkuCount > 0 && <div className="text-[10px] text-slate-500 dark:text-slate-400">{row.bkuCount} brs</div>}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-slate-600 dark:text-slate-300 text-xs whitespace-nowrap">
                        {fmtPctId(row.pctBku)}
                      </td>
                      <td className={`px-2 py-2 text-right font-semibold text-xs whitespace-nowrap ${row.sisa < 0 ? 'text-rose-700 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
                        {fmtRp(row.sisa, false)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={`font-extrabold ${klop ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-500/10 text-rose-900 dark:text-rose-200'}`}>
                    <td colSpan={2} className="py-2.5 px-3 text-right uppercase text-xs">Jumlah Total 12 Komponen</td>
                    <td className="py-2.5 px-2 text-right text-xs whitespace-nowrap">{fmtRp(data.totalOp, false)}</td>
                    <td className="py-2.5 px-2 text-right text-xs whitespace-nowrap">{fmtRp(data.totalMod, false)}</td>
                    <td className="py-2.5 px-2.5 text-right text-xs whitespace-nowrap">{fmtRp(data.totalRkas, false)}</td>
                    <td className="py-2.5 px-2 text-right text-xs whitespace-nowrap">{fmtPctId(data.pctTotal)}</td>
                    <td className="py-2.5 px-2.5 text-right text-xs whitespace-nowrap">{fmtRp(data.totalBku, false)}</td>
                    <td className="py-2.5 px-2 text-right text-xs whitespace-nowrap">{fmtPctId(data.bkuPct)}</td>
                    <td className="py-2.5 px-2.5 text-right text-xs whitespace-nowrap">{fmtRp(data.totalSisa, false)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
              Tersimpan otomatis di perangkat ini (<code>asik_rkas12</code>). Realisasi BKU dihitung dari
              impor BKU ARKAS ({data.bku.totalRows} baris pengeluaran) dan dipetakan ke komponen lewat pola
              program/rekening/kategori/uraian.
            </p>

            <AsikDocPreview html={html} emptyText="Belum ada data untuk pratinjau dokumen." />
          </div>
        </div>
      </div>
    </div>
  )
}
