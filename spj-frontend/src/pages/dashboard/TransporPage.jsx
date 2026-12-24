// ASIK — Halaman Transpor & SPPD (port alur spjjf modul transpor, render ASIK glass premium).
// Data: storageHelper `asik_transpor`; rekap pajak memakai pajakItems dari state live ASIK.
import { useMemo, useState } from 'react'
import storageHelper from '../../utils/storageHelper'
import Topbar from '../../components/layout/Topbar'
import { useToast } from '../../components/ui/Toast'
import AsikDocPreview from '../../components/asik/AsikDocPreview'
import { printDocHtml } from '../../utils/printDoc'
import { buildLiveAsikState } from '../../asik-app/liveState'
import { loadTranspor, saveTranspor, newId } from '../../asik-app/modulStore'
import {
  buildTransporBuktiDoc,
  buildTransporKwitansiDoc,
  buildTransporSptDoc,
  buildTransporSppdDoc,
  buildTransporVisumDoc,
  buildTransporPaketHtml,
  buildRekapPajakDocHtml,
} from '../../asik-core/transporPrint'
import { defaultPajakConfig } from '../../asik-core/pajak'
import { calcTransporTotals } from '../../asik-core/transpor'

const SHEETS = [
  { id: 'bukti', label: 'Bukti Penerima' },
  { id: 'kwitansi', label: 'Kwitansi' },
  { id: 'spt', label: 'SPT' },
  { id: 'sppd', label: 'SPPD' },
  { id: 'visum', label: 'Visum' },
  { id: 'paket', label: 'Paket Lengkap' },
  { id: 'pajak', label: 'Rekap Pajak' },
]

const FIELD = 'w-full px-3 py-2 text-xs border border-slate-200 dark:border-transparent rounded-lg outline-none focus:border-primary bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100'

function emptyTranspor() {
  const now = new Date().toISOString().slice(0, 10)
  return {
    id: newId('tr'),
    tanggal: now,
    bulanKey: now.slice(0, 7),
    nomorBnu: '',
    nomorSpt: '',
    nomorSppd: '',
    kodeRekening: '5.1.02.04.01.0003',
    program: '',
    kegiatan: '',
    maksud: '',
    tempatBerangkat: '',
    tempatTujuan: '',
    tanggalKembali: now,
    alatAngkut: '',
    lamaPerjalanan: '1 Hari',
    participants: [],
  }
}

function Input({ label, value, onChange, type = 'text', placeholder = '', className = '' }) {
  return (
    <label className={`block text-[11px] font-semibold text-slate-600 dark:text-slate-300 ${className}`}>
      {label}
      <input type={type} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`mt-1 ${FIELD}`} />
    </label>
  )
}

export default function TransporPage() {
  const toast = useToast()
  const [items, setItems] = useState(() => loadTranspor())
  const [selectedId, setSelectedId] = useState(() => loadTranspor()[0]?.id || '')
  const [sheet, setSheet] = useState('bukti')

  const st = useMemo(() => buildLiveAsikState(storageHelper), [])
  const selected = items.find((t) => t.id === selectedId) || null
  const pajakCfg = useMemo(() => defaultPajakConfig(), [])

  const commit = (next) => { setItems(next); saveTranspor(next) }

  const tambah = () => {
    const t = emptyTranspor()
    commit([...items, t])
    setSelectedId(t.id)
    toast.success('Item transpor baru ditambahkan')
  }

  const hapus = () => {
    if (!selected) return
    const next = items.filter((t) => t.id !== selected.id)
    commit(next)
    setSelectedId(next[0]?.id || '')
    toast.info('Item transpor dihapus')
  }

  const updateField = (key, val) => {
    if (!selected) return
    let next = items.map((t) => (t.id === selected.id ? { ...t, [key]: val } : t))
    if (key === 'tanggal' && typeof val === 'string' && val.length >= 7) {
      const i = next.findIndex((t) => t.id === selected.id)
      next[i] = { ...next[i], bulanKey: val.slice(0, 7) }
    }
    commit(next)
  }

  const parts = Array.isArray(selected?.participants) ? selected.participants : []
  const updateParts = (list) => updateField('participants', list)
  const tambahPart = () => updateParts([...parts, { id: newId('pt'), nama: '', jabatan: '', volume: 1, satuan: 'Perjalanan', tarif: 75000 }])
  const updatePart = (id, patch) => updateParts(parts.map((p) => (p.id === id ? { ...p, ...patch } : p)))

  const html = useMemo(() => {
    if (!selected) return ''
    const emp = st.employees
    switch (sheet) {
      case 'kwitansi':
        return buildTransporKwitansiDoc(selected, st.school, emp)
      case 'spt':
        return buildTransporSptDoc(selected, st.school, emp)
      case 'sppd':
        return buildTransporSppdDoc(selected, st.school, emp)
      case 'visum':
        return buildTransporVisumDoc(selected, st.school, emp)
      case 'paket':
        return buildTransporPaketHtml(selected, st.school, emp)
      case 'pajak':
        return buildRekapPajakDocHtml(st.pajakItems, st.school, emp, { cfg: pajakCfg, activeMonth: 'all', year: String(new Date().getFullYear()) })
      case 'bukti':
      default:
        return buildTransporBuktiDoc(selected, st.school, emp)
    }
  }, [selected, sheet, st, pajakCfg])

  const tot = selected ? calcTransporTotals(selected) : { count: 0, total: 0 }

  return (
    <div className="flex flex-col min-h-screen">
      <Topbar title="Transpor & SPPD" subtitle="Perjalanan dinas: bukti, kwitansi, SPT, SPPD, visum & rekap pajak" />

      <div className="p-lg space-y-lg flex-1">
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100 dark:border-white/10">
            <span className="material-symbols-outlined text-primary">flight_takeoff</span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Data Transpor</h2>
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}
              className="ml-2 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200">
              {items.length === 0 && <option value="">— belum ada data —</option>}
              {items.map((t) => <option key={t.id} value={t.id}>{t.kegiatan || 'Tanpa kegiatan'} · {t.tanggal || '-'}</option>)}
            </select>
            {selected && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                {tot.count} orang · Rp {tot.total.toLocaleString('id-ID')}
              </span>
            )}
            <div className="ml-auto flex gap-2">
              <button onClick={tambah} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:opacity-90">+ Tambah</button>
              <button onClick={hapus} disabled={!selected}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-600 dark:bg-red-500/10 disabled:opacity-40">Hapus</button>
              <button onClick={() => printDocHtml(html, 'Transpor', { paperSize: st.paperSize })} disabled={!html}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 disabled:opacity-40 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">print</span> Cetak
              </button>
            </div>
          </div>

          {selected ? (
            <div className="grid lg:grid-cols-3 gap-4 p-4">
              <div className="lg:col-span-1 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Tanggal Berangkat" type="date" value={selected.tanggal} onChange={(v) => updateField('tanggal', v)} />
                  <Input label="Tanggal Kembali" type="date" value={selected.tanggalKembali} onChange={(v) => updateField('tanggalKembali', v)} />
                </div>
                <Input label="Kegiatan" value={selected.kegiatan} onChange={(v) => updateField('kegiatan', v)} placeholder="Rapat / Supervisi …" />
                <Input label="Maksud" value={selected.maksud} onChange={(v) => updateField('maksud', v)} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Berangkat dari" value={selected.tempatBerangkat} onChange={(v) => updateField('tempatBerangkat', v)} />
                  <Input label="Tujuan" value={selected.tempatTujuan} onChange={(v) => updateField('tempatTujuan', v)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Nomor BNU" value={selected.nomorBnu} onChange={(v) => updateField('nomorBnu', v)} />
                  <Input label="Nomor SPT" value={selected.nomorSpt} onChange={(v) => updateField('nomorSpt', v)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Nomor SPPD" value={selected.nomorSppd} onChange={(v) => updateField('nomorSppd', v)} />
                  <Input label="Lama Perjalanan" value={selected.lamaPerjalanan} onChange={(v) => updateField('lamaPerjalanan', v)} />
                </div>

                <div className="pt-1">
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Peserta ({parts.length})</h3>
                    <button onClick={tambahPart} className="px-2 py-1 rounded-md text-[10.5px] font-bold bg-primary/10 text-primary">+ Peserta</button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {parts.length === 0 && <p className="text-[11px] text-slate-500">Belum ada peserta. Kosong = kepala sekolah sebagai default pada SPT/SPPD.</p>}
                    {parts.map((p) => (
                      <div key={p.id} className="rounded-xl border border-slate-200 dark:border-white/10 p-2 space-y-1.5 bg-white/70 dark:bg-white/5">
                        <div className="flex gap-1.5">
                          <input value={p.nama || ''} onChange={(e) => updatePart(p.id, { nama: e.target.value })} placeholder="Nama" className={`flex-1 ${FIELD}`} />
                          <button onClick={() => updateParts(parts.filter((x) => x.id !== p.id))} className="px-1.5 text-red-500 text-xs font-bold">×</button>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          <input value={p.jabatan || ''} onChange={(e) => updatePart(p.id, { jabatan: e.target.value })} placeholder="Jabatan" className={FIELD} />
                          <input type="number" value={p.volume ?? 1} onChange={(e) => updatePart(p.id, { volume: Number(e.target.value) || 0 })} placeholder="Vol" className={FIELD} />
                          <input value={p.satuan || ''} onChange={(e) => updatePart(p.id, { satuan: e.target.value })} placeholder="Satuan" className={FIELD} />
                          <input type="number" value={p.tarif ?? 0} onChange={(e) => updatePart(p.id, { tarif: Number(e.target.value) || 0 })} placeholder="Tarif" className={FIELD} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {SHEETS.map((s) => (
                    <button key={s.id} onClick={() => setSheet(s.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${sheet === s.id ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'}`}>
                      {s.label}
                    </button>
                  ))}
                </div>
                <AsikDocPreview html={html} emptyText="Pilih atau tambah data transpor untuk melihat dokumen." />
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              {sheet === 'pajak' ? (
                <AsikDocPreview html={html} />
              ) : (
                <>Belum ada data transpor. Klik <b>+ Tambah</b> untuk memulai.</>
              )}
            </div>
          )}
        </div>

        <div className="glass-surface p-lg rounded-2xl">
          <div className="flex items-start gap-sm">
            <span className="material-symbols-outlined text-primary text-lg">info</span>
            <div>
              <h4 className="font-label-md text-text-high mb-1">Tentang Modul Transpor</h4>
              <p className="text-text-low text-sm">
                Lima lembar perjalanan dinas (Bukti, Kwitansi, SPT, SPPD, Visum) plus Paket Lengkap dan
                Rekap Rincian Pembayaran Pajak yang dihitung dari data pajak ASIK.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
