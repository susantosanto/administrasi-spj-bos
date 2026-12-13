// ASIK — Halaman Honor / Upah Tukang / Ekskul / Kuota (port alur spjjf modul honor, render ASIK glass premium).
// Data: storageHelper `asik_honor` ({periods, recipients} per mode); dokumen di-render builder asik-core.
import { useMemo, useState } from 'react'
import storageHelper from '../../utils/storageHelper'
import Topbar from '../../components/layout/Topbar'
import { useToast } from '../../components/ui/Toast'
import AsikDocPreview from '../../components/asik/AsikDocPreview'
import { printDocHtml } from '../../utils/printDoc'
import { buildLiveAsikState } from '../../asik-app/liveState'
import { loadHonor, saveHonor, newId } from '../../asik-app/modulStore'
import { getPayModeConfig, buildHonorDaftarDocHtml, buildHonorRekapDocHtml, buildEkskulJadwalDocHtml, buildEkskulFotoDocHtml } from '../../asik-core/honorDocs'
import { buildHonorKwitansiDocHtml } from '../../asik-core/honorPrint'

const MODES = [
  { id: 'guru', label: 'Honor Guru/Tendik' },
  { id: 'tukang', label: 'Upah Tukang' },
  { id: 'ekskul', label: 'Honor Ekskul' },
  { id: 'kuota', label: 'Pulsa / Kuota' },
]

const SHEETS_COMMON = [
  { id: 'daftar', label: 'Daftar Penerima' },
  { id: 'kwitansi', label: 'Kwitansi' },
  { id: 'rekap', label: 'Rekapitulasi' },
]
const SHEETS_EKSKUL = [
  ...SHEETS_COMMON,
  { id: 'jadwal', label: 'Jadwal Kehadiran' },
  { id: 'foto', label: 'Dokumentasi Foto' },
]

const FIELD = 'w-full px-3 py-2 text-xs border border-slate-200 dark:border-transparent rounded-lg outline-none focus:border-primary bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100'
const TH = 'px-2 py-1.5 text-left text-[10.5px] font-bold uppercase tracking-wide text-slate-500'
const TD = 'px-2 py-1'

function emptyPeriod(mode) {
  const cfg = getPayModeConfig(mode)
  const now = new Date()
  const bln = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][now.getMonth()]
  return {
    id: newId('per'),
    bulanKey: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    bulanTahun: `${bln} ${now.getFullYear()}`,
    nomorBnu: '',
    kodeRekening: cfg.mode === 'tukang' ? '5.1.02.02.01.0016' : cfg.mode === 'ekskul' ? '5.1.02.02.01.0029' : cfg.mode === 'kuota' ? '5.1.02.02.01.0063' : '5.1.02.02.01.0013',
    program: '',
    uraian: '',
    tanggal: now.toISOString().slice(0, 10),
    tanggalLunas: now.toISOString().slice(0, 10),
    recipients: [],
  }
}

function emptyRecipient(mode) {
  return { id: newId('rec'), aktif: true, nama: '', nuptk: '', jabatan: '', volume: 1, satuan: mode === 'tukang' ? 'Hari' : 'Jam', tarif: 0, pphPersen: 0 }
}

function Input({ label, value, onChange, type = 'text', placeholder = '', className = '' }) {
  return (
    <label className={`block text-[11px] font-semibold text-slate-600 dark:text-slate-300 ${className}`}>
      {label}
      <input type={type} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`mt-1 ${FIELD}`} />
    </label>
  )
}

export default function HonorPage() {
  const toast = useToast()
  const [store, setStore] = useState(() => loadHonor())
  const [mode, setMode] = useState('guru')
  const [perId, setPerId] = useState(() => loadHonor().periods.guru?.[0]?.id || '')
  const [sheet, setSheet] = useState('daftar')

  const st = useMemo(() => buildLiveAsikState(storageHelper), [])
  const cfg = getPayModeConfig(mode)
  const periods = store.periods[mode] || []
  const recsFallback = store.recipients[mode] || []
  const selected = periods.find((p) => p.id === perId) || null
  const sheets = mode === 'ekskul' ? SHEETS_EKSKUL : SHEETS_COMMON

  const commit = (next) => { setStore(next); saveHonor(next) }

  const switchMode = (m) => {
    setMode(m)
    setPerId(store.periods[m]?.[0]?.id || '')
    setSheet('daftar')
  }

  const tambahPeriode = () => {
    const p = emptyPeriod(mode)
    const next = { ...store, periods: { ...store.periods, [mode]: [...periods, p] } }
    commit(next)
    setPerId(p.id)
    toast.success(`Periode ${cfg.shortLabel} ditambahkan`)
  }

  const hapusPeriode = () => {
    if (!selected) return
    const next = { ...store, periods: { ...store.periods, [mode]: periods.filter((p) => p.id !== selected.id) } }
    commit(next)
    setPerId(next.periods[mode][0]?.id || '')
    toast.info('Periode dihapus')
  }

  const updatePeriod = (patch) => {
    if (!selected) return
    const next = { ...store, periods: { ...store.periods, [mode]: periods.map((p) => (p.id === selected.id ? { ...p, ...patch } : p)) } }
    commit(next)
  }

  const updateRec = (recId, patch) => {
    const list = (selected?.recipients && selected.recipients.length ? selected.recipients : recsFallback)
    const nextList = list.map((r) => (r.id === recId ? { ...r, ...patch } : r))
    updatePeriod({ recipients: nextList })
  }

  const tambahRec = () => {
    const list = (selected?.recipients && selected.recipients.length ? selected.recipients : recsFallback)
    updatePeriod({ recipients: [...list, emptyRecipient(mode)] })
  }

  const hapusRec = (recId) => {
    const list = (selected?.recipients && selected.recipients.length ? selected.recipients : recsFallback)
    updatePeriod({ recipients: list.filter((r) => r.id !== recId) })
  }

  const setModeRecipients = (list) => {
    const next = {
      ...store,
      periods: { ...store.periods, [mode]: periods.map((p) => (p.id === selected?.id ? { ...p, recipients: undefined } : p)) },
      recipients: { ...store.recipients, [mode]: list },
    }
    commit(next)
    toast.success(`Daftar penerima ${cfg.shortLabel} dijadikan default mode`)
  }

  // ---- jadwal ekskul ----
  const schedules = Array.isArray(selected?.schedules) ? selected.schedules : []
  const updateSchedules = (list) => updatePeriod({ schedules: list })
  const tambahJadwal = () => updateSchedules([...schedules, { id: newId('sch'), tanggal: new Date().toISOString().slice(0, 10), waktu: '07.00', bidang: '', pembinaNama: '', materi: '', jumlahSiswa: 0, status: 'Hadir' }])
  const updateJadwal = (id, patch) => updateSchedules(schedules.map((s) => (s.id === id ? { ...s, ...patch } : s)))

  // ---- foto ekskul ----
  const photos = Array.isArray(selected?.photos) ? selected.photos : []
  const photoLayout = String(selected?.photoLayout || '2')
  const simpanFoto = (idx, dataUrl) => {
    const next = [...photos]
    next[idx] = { ...(next[idx] || {}), dataUrl, caption: next[idx]?.caption || '', bidang: next[idx]?.bidang || '', pembina: next[idx]?.pembina || '', tanggal: next[idx]?.tanggal || selected?.tanggal || '' }
    updatePeriod({ photos: next })
  }
  const onPilihFoto = (idx, file) => {
    if (!file) return
    if (file.size > 700 * 1024) {
      toast.error('Foto lebih dari 700 KB — kompres dulu agar hemat penyimpanan browser.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => simpanFoto(idx, String(reader.result))
    reader.readAsDataURL(file)
  }

  const html = useMemo(() => {
    if (!selected) return ''
    const base = { mode, recipientsFallback: recsFallback }
    switch (sheet) {
      case 'kwitansi':
        return buildHonorKwitansiDocHtml(selected, st.school, st.employees, (selected.recipients && selected.recipients.length ? selected.recipients : recsFallback))
      case 'rekap':
        return buildHonorRekapDocHtml(periods, st.school, st.employees, { ...base, activeMonth: 'all' })
      case 'jadwal':
        return buildEkskulJadwalDocHtml(selected, st.school, st.employees)
      case 'foto':
        return buildEkskulFotoDocHtml(selected, st.school, st.employees, { recipientsFallback: recsFallback })
      case 'daftar':
      default:
        return buildHonorDaftarDocHtml(selected, st.school, st.employees, base)
    }
  }, [selected, sheet, mode, st, recsFallback, periods])

  const activeRecs = (selected?.recipients && selected.recipients.length ? selected.recipients : recsFallback)

  return (
    <div className="flex flex-col min-h-screen">
      <Topbar title="Honorarium & Upah" subtitle="Honor guru, upah tukang, pembina ekskul & kuota internet" />

      <div className="p-lg space-y-lg flex-1">
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100 dark:border-white/10">
            <span className="material-symbols-outlined text-primary">payments</span>
            <div className="flex gap-1.5 ml-1">
              {MODES.map((m) => (
                <button key={m.id} onClick={() => switchMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${mode === m.id ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <select value={perId} onChange={(e) => setPerId(e.target.value)}
              className="ml-auto px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200">
              {periods.length === 0 && <option value="">— belum ada periode —</option>}
              {periods.map((p) => <option key={p.id} value={p.id}>{p.bulanTahun || p.bulanKey} · {p.nomorBnu || 'tanpa BNU'}</option>)}
            </select>
            <div className="flex gap-2">
              <button onClick={tambahPeriode} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:opacity-90">+ Periode</button>
              <button onClick={hapusPeriode} disabled={!selected}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-600 dark:bg-red-500/10 disabled:opacity-40">Hapus</button>
              <button onClick={() => printDocHtml(html, 'Honor', { paperSize: st.paperSize })} disabled={!html}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 disabled:opacity-40 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">print</span> Cetak
              </button>
            </div>
          </div>

          {selected ? (
            <div className="grid lg:grid-cols-3 gap-4 p-4">
              <div className="lg:col-span-1 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Bulan Tahun" value={selected.bulanTahun} onChange={(v) => updatePeriod({ bulanTahun: v, bulanKey: v })} placeholder="Agustus 2026" />
                  <Input label="Nomor BNU" value={selected.nomorBnu} onChange={(v) => updatePeriod({ nomorBnu: v })} />
                </div>
                <Input label="Uraian Pembayaran" value={selected.uraian} onChange={(v) => updatePeriod({ uraian: v })} placeholder="Honorarium bulan …" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Tanggal Dokumen" type="date" value={selected.tanggal} onChange={(v) => updatePeriod({ tanggal: v })} />
                  <Input label="Tanggal Lunas" type="date" value={selected.tanggalLunas} onChange={(v) => updatePeriod({ tanggalLunas: v })} />
                </div>
                <Input label="Kode Rekening" value={selected.kodeRekening} onChange={(v) => updatePeriod({ kodeRekening: v })} />

                <div className="pt-1">
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Penerima ({activeRecs.length})</h3>
                    <div className="flex gap-1.5">
                      <button onClick={tambahRec} className="px-2 py-1 rounded-md text-[10.5px] font-bold bg-primary/10 text-primary">+ Penerima</button>
                      <button onClick={() => setModeRecipients(activeRecs)} title="Jadikan penerima mode ini sebagai default"
                        className="px-2 py-1 rounded-md text-[10.5px] font-bold bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">Simpan sbg default</button>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {activeRecs.length === 0 && <p className="text-[11px] text-slate-500">Belum ada penerima. Klik + Penerima.</p>}
                    {activeRecs.map((r) => (
                      <div key={r.id} className="rounded-xl border border-slate-200 dark:border-white/10 p-2 space-y-1.5 bg-white/70 dark:bg-white/5">
                        <div className="flex gap-1.5">
                          <input value={r.nama || ''} onChange={(e) => updateRec(r.id, { nama: e.target.value })} placeholder="Nama"
                            className={`flex-1 ${FIELD}`} />
                          <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500 px-1" title="Aktif">
                            <input type="checkbox" checked={r.aktif !== false} onChange={(e) => updateRec(r.id, { aktif: e.target.checked })} />
                            Aktif
                          </label>
                          <button onClick={() => hapusRec(r.id)} className="px-1.5 text-red-500 text-xs font-bold" title="Hapus">×</button>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          <input value={r.nuptk || ''} onChange={(e) => updateRec(r.id, { nuptk: e.target.value })} placeholder={cfg.colId} className={FIELD} />
                          <input value={r.jabatan || ''} onChange={(e) => updateRec(r.id, { jabatan: e.target.value })} placeholder={cfg.colJabatan} className={FIELD} />
                          <input type="number" value={r.volume ?? 0} onChange={(e) => updateRec(r.id, { volume: Number(e.target.value) || 0 })} placeholder={cfg.colVol} className={FIELD} />
                          <input type="number" value={r.tarif ?? 0} onChange={(e) => updateRec(r.id, { tarif: Number(e.target.value) || 0 })} placeholder="Tarif" className={FIELD} />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input value={r.satuan || ''} onChange={(e) => updateRec(r.id, { satuan: e.target.value })} placeholder="Satuan" className={FIELD} />
                          <input type="number" value={r.pphPersen ?? 0} onChange={(e) => updateRec(r.id, { pphPersen: Number(e.target.value) || 0 })} placeholder="PPh %" className={FIELD} />
                          <span className="text-[10px] text-slate-500 self-center">Bruto: {((Number(r.volume) || 0) * (Number(r.tarif) || 0)).toLocaleString('id-ID')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {sheets.map((s) => (
                    <button key={s.id} onClick={() => setSheet(s.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${sheet === s.id ? 'bg-primary text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'}`}>
                      {s.label}
                    </button>
                  ))}
                </div>

                {sheet === 'jadwal' && mode === 'ekskul' && (
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-2 bg-white/70 dark:bg-white/5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Jadwal Kehadiran Pembina</h3>
                      <button onClick={tambahJadwal} className="px-2 py-1 rounded-md text-[10.5px] font-bold bg-primary/10 text-primary">+ Jadwal</button>
                    </div>
                    {schedules.length === 0 && <p className="text-[11px] text-slate-500">Belum ada jadwal.</p>}
                    {schedules.map((s) => (
                      <div key={s.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="date" value={s.tanggal || ''} onChange={(e) => updateJadwal(s.id, { tanggal: e.target.value })} className={`col-span-3 ${FIELD}`} />
                        <input value={s.bidang || ''} onChange={(e) => updateJadwal(s.id, { bidang: e.target.value })} placeholder="Bidang" className={`col-span-3 ${FIELD}`} />
                        <input value={s.pembinaNama || ''} onChange={(e) => updateJadwal(s.id, { pembinaNama: e.target.value })} placeholder="Pembina" className={`col-span-3 ${FIELD}`} />
                        <input type="number" value={s.jumlahSiswa ?? 0} onChange={(e) => updateJadwal(s.id, { jumlahSiswa: Number(e.target.value) || 0 })} placeholder="Siswa" className={`col-span-2 ${FIELD}`} />
                        <button onClick={() => updateSchedules(schedules.filter((x) => x.id !== s.id))} className="col-span-1 text-red-500 font-bold text-xs">×</button>
                      </div>
                    ))}
                  </div>
                )}

                {sheet === 'foto' && mode === 'ekskul' && (
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-2 bg-white/70 dark:bg-white/5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Foto Kegiatan</h3>
                      <select value={photoLayout} onChange={(e) => updatePeriod({ photoLayout: e.target.value })}
                        className="px-2 py-1 text-[11px] rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5">
                        <option value="1">1 foto besar</option>
                        <option value="2">2 foto</option>
                        <option value="4">4 foto (grid)</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[0, 1, 2, 3].map((i) => (
                        <label key={i} className="block rounded-lg border border-dashed border-slate-300 dark:border-white/15 p-2 text-center cursor-pointer hover:border-primary">
                          {photos[i]?.dataUrl
                            ? <img src={photos[i].dataUrl} alt={`Foto ${i + 1}`} className="max-h-24 mx-auto object-contain" />
                            : <span className="text-[10.5px] text-slate-500">Foto {i + 1} — klik untuk unggah</span>}
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => onPilihFoto(i, e.target.files?.[0])} />
                        </label>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-500">Maks 700 KB per foto (disimpan sebagai data-URL di browser).</p>
                  </div>
                )}

                <AsikDocPreview html={html} emptyText="Pilih atau tambah periode untuk melihat dokumen." />
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada periode <b>{cfg.shortLabel}</b>. Klik <b>+ Periode</b> untuk memulai.
            </div>
          )}
        </div>

        <div className="glass-surface p-lg rounded-2xl">
          <div className="flex items-start gap-sm">
            <span className="material-symbols-outlined text-primary text-lg">info</span>
            <div>
              <h4 className="font-label-md text-text-high mb-1">Tentang Modul Honor</h4>
              <p className="text-text-low text-sm">
                Empat mode pembayaran (guru/tendik, tukang, ekskul, kuota) dengan dokumen Daftar, Kwitansi,
                Rekapitulasi — plus Jadwal kehadiran &amp; Dokumentasi foto untuk ekskul.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
