// ASIK — Panel Buku Pembantu & Berita Acara Kas (tab di halaman BKU).
// Data: bkuLedger + pajakItems + school dari liveState (sumber kebenaran storageHelper);
// config panel disimpan di `buku_pembantu_cfg`. Render builder asik-core `bukuPembantu.ts`.
import { useMemo, useState } from 'react'
import storageHelper from '../../utils/storageHelper'
import AsikDocPreview from '../asik/AsikDocPreview'
import { printDocHtml } from '../../utils/printDoc'
import { buildLiveAsikState } from '../../asik-app/liveState'
import {
  computeBukuPembantuAndBaKasData,
  buildBukuPembantuOrBaKasDocHtml,
  defaultBukuConfig,
} from '../../asik-core/bukuPembantu'

const CFG_KEY = 'buku_pembantu_cfg'
const FIELD = 'px-3 py-2 text-xs border border-slate-200 dark:border-transparent rounded-lg outline-none focus:border-primary bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100'

const JENIS = [
  { id: 'bank', label: 'Bank' },
  { id: 'tunai', label: 'Kas Tunai' },
  { id: 'pajak', label: 'Pajak' },
  { id: 'bakas', label: 'Berita Acara Kas' },
]

export default function BukuPembantuPanel() {
  const st = useMemo(() => buildLiveAsikState(storageHelper), [])
  const [cfg, setCfg] = useState(() => ({ ...defaultBukuConfig(), ...(storageHelper.get(CFG_KEY, {}) || {}) }))

  const update = (patch) => {
    const next = { ...cfg, ...patch }
    setCfg(next)
    storageHelper.set(CFG_KEY, next)
  }

  const year = String(st.school?.tahun || new Date().getFullYear()).match(/20\d{2}/)?.[0] || String(new Date().getFullYear())

  const data = useMemo(
    () => computeBukuPembantuAndBaKasData({ bkuLedger: st.bkuLedger, pajakItems: st.pajakItems, cfg, year }),
    [st, cfg, year],
  )

  const html = useMemo(
    () => buildBukuPembantuOrBaKasDocHtml(data, st.school, st.employees),
    [data, st],
  )

  const bulanOptions = ['all', ...data.workedMonths]

  return (
    <div className="glass-surface rounded-2xl overflow-hidden">
      <div className="p-lg border-b border-outline-variant flex flex-wrap items-center justify-between gap-md bg-surface-container-low">
        <div>
          <h4 className="font-headline-sm text-headline-sm font-bold text-on-surface">
            Buku Pembantu &amp; Berita Acara Kas
            <span className="text-text-low text-label-md font-normal ml-2">
              ({data.workedMonths.length} bulan berdata · {year})
            </span>
          </h4>
          <p className="text-text-low text-sm">
            Rekening bank, kas tunai, dan pajak dari baris BKU — plus BA pemeriksaan kas bulanan.
          </p>
        </div>
        <button
          onClick={() => printDocHtml(html, 'Buku Pembantu', { paperSize: st.paperSize })}
          disabled={!html}
          className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 disabled:opacity-40 flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-sm">print</span> Cetak
        </button>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1">Jenis Buku</div>
            <div className="flex gap-1.5">
              {JENIS.map((j) => (
                <button
                  key={j.id}
                  onClick={() => update({ jenisBuku: j.id })}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${
                    cfg.jenisBuku === j.id ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {j.label}
                </button>
              ))}
            </div>
          </div>

          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Bulan
            <select value={cfg.bulan} onChange={(e) => update({ bulan: e.target.value })} className={`ml-2 ${FIELD}`}>
              {bulanOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {mk === 'all' ? 'Semua Bulan' : new Date(mk + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
                </option>
              ))}
            </select>
          </label>

          {cfg.jenisBuku === 'bank' && (
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Nama Bank
              <input value={cfg.namaBank} onChange={(e) => update({ namaBank: e.target.value })} className={`ml-2 ${FIELD}`} />
            </label>
          )}

          {cfg.jenisBuku === 'bakas' && (
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Nomor BA (opsional)
              <input value={cfg.nomorBa} onChange={(e) => update({ nomorBa: e.target.value })} placeholder="421.2/BA-KAS/…"
                className={`ml-2 ${FIELD}`} />
            </label>
          )}
        </div>

        {data.workedMonths.length === 0 && (
          <p className="text-[11px] text-slate-500 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2">
            Belum ada baris BKU tahun {year}. Impor BKU ARKAS dulu di tab Belanja.
          </p>
        )}

        <AsikDocPreview html={html} emptyText="Belum ada data BKU untuk membuku pembantu." />
      </div>
    </div>
  )
}
