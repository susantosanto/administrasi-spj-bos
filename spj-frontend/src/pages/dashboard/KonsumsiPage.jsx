// ASIK — Halaman Konsumsi Kegiatan (port alur spjjf modul konsumsi, render ASIK glass premium).
// Data: storageHelper `asik_meetings`; dokumen di-render builder asik-core (konsumsiPrint).
import { useMemo, useState } from 'react'
import storageHelper from '../../utils/storageHelper'
import Topbar from '../../components/layout/Topbar'
import { useToast } from '../../components/ui/Toast'
import AsikDocPreview from '../../components/asik/AsikDocPreview'
import { printDocHtml } from '../../utils/printDoc'
import { buildLiveAsikState } from '../../asik-app/liveState'
import { loadMeetings, saveMeetings, loadHonor, newId } from '../../asik-app/modulStore'
import {
  buildPenerimaKonsumsiHtml,
  buildDaftarHadirKegiatanHtml,
  buildResumeRapatHtml,
  buildDokumentasiKonsumsiHtml,
  buildKonsumsiPaketHtml,
} from '../../asik-core/konsumsiPrint'

const SHEETS = [
  { id: 'penerima', label: 'Bukti Penerima' },
  { id: 'hadir', label: 'Daftar Hadir' },
  { id: 'resume', label: 'Resume Rapat' },
  { id: 'dokumentasi', label: 'Dokumentasi' },
  { id: 'paket', label: 'Paket Lengkap' },
]

const FIELD = 'w-full px-3 py-2 text-xs border border-slate-200 dark:border-transparent rounded-lg outline-none focus:border-primary bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100'

function emptyMeeting() {
  const now = new Date().toISOString().slice(0, 10)
  return {
    id: newId('mtg'),
    tanggal: now,
    bulanKey: now.slice(0, 7),
    nomorBnu: '',
    agenda: '',
    tempat: '',
    waktu: '08.00 WIB',
    nominal: 0,
    jumlahPeserta: 0,
    volumePerOrang: 1,
    hargaSatuan: 0,
    namaTamu: '',
    ketTamu: '',
    program: '',
    kodeKegiatan: '',
    resume: '',
  }
}

function Input({ label, value, onChange, type = 'text', placeholder = '' }) {
  return (
    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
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

export default function KonsumsiPage() {
  const toast = useToast()
  const [meetings, setMeetings] = useState(() => loadMeetings())
  const [selectedId, setSelectedId] = useState(() => loadMeetings()[0]?.id || '')
  const [sheet, setSheet] = useState('penerima')

  const st = useMemo(() => buildLiveAsikState(storageHelper), [])
  const tukangRecipients = useMemo(() => loadHonor().recipients.tukang || [], [])

  const selected = meetings.find((m) => m.id === selectedId) || null

  const commit = (next) => {
    setMeetings(next)
    saveMeetings(next)
  }

  const updateField = (key, val) => {
    if (!selected) return
    const next = meetings.map((m) => (m.id === selected.id ? { ...m, [key]: val } : m))
    if (key === 'tanggal' && typeof val === 'string' && val.length >= 7) {
      const i = next.findIndex((m) => m.id === selected.id)
      next[i] = { ...next[i], bulanKey: val.slice(0, 7) }
    }
    commit(next)
  }

  const tambah = () => {
    const m = emptyMeeting()
    commit([...meetings, m])
    setSelectedId(m.id)
    toast.success('Rapat/konsumsi baru ditambahkan')
  }

  const hapus = () => {
    if (!selected) return
    const next = meetings.filter((m) => m.id !== selected.id)
    commit(next)
    setSelectedId(next[0]?.id || '')
    toast.info('Data konsumsi dihapus')
  }

  const html = useMemo(() => {
    if (!selected) return ''
    const opts = { tukangRecipients }
    switch (sheet) {
      case 'hadir':
        return buildDaftarHadirKegiatanHtml(selected, st.school, st.employees, undefined, '', undefined, tukangRecipients)
      case 'resume':
        return buildResumeRapatHtml(selected, st.school, st.employees)
      case 'dokumentasi':
        return buildDokumentasiKonsumsiHtml(selected, st.school, st.employees)
      case 'paket':
        return buildKonsumsiPaketHtml(selected, st.school, st.employees, opts)
      case 'penerima':
      default:
        return buildPenerimaKonsumsiHtml(selected, st.school, st.employees, undefined, '', undefined, tukangRecipients)
    }
  }, [selected, sheet, st, tukangRecipients])

  return (
    <div className="flex flex-col min-h-screen">
      <Topbar title="Konsumsi Kegiatan" subtitle="Bukti penerima konsumsi, daftar hadir, resume & dokumentasi" />

      <div className="p-lg space-y-lg flex-1">
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100 dark:border-white/10">
            <span className="material-symbols-outlined text-primary">restaurant</span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Data Konsumsi / Rapat</h2>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="ml-2 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200"
            >
              {meetings.length === 0 && <option value="">— belum ada data —</option>}
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.agenda || 'Tanpa agenda'} · {m.tanggal || '-'}
                </option>
              ))}
            </select>
            <div className="ml-auto flex gap-2">
              <button onClick={tambah} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:opacity-90">+ Tambah</button>
              <button onClick={hapus} disabled={!selected}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-600 dark:bg-red-500/10 disabled:opacity-40">Hapus</button>
              <button onClick={() => printDocHtml(html, 'Konsumsi', { paperSize: st.paperSize })} disabled={!html}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 disabled:opacity-40 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">print</span> Cetak
              </button>
            </div>
          </div>

          {selected ? (
            <div className="grid lg:grid-cols-3 gap-4 p-4">
              <div className="lg:col-span-1 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Tanggal" type="date" value={selected.tanggal} onChange={(v) => updateField('tanggal', v)} />
                  <Input label="Nomor BNU" value={selected.nomorBnu} onChange={(v) => updateField('nomorBnu', v)} placeholder="BNU-…" />
                </div>
                <Input label="Agenda / Kegiatan" value={selected.agenda} onChange={(v) => updateField('agenda', v)} placeholder="Rapat Koordinasi …" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Tempat" value={selected.tempat} onChange={(v) => updateField('tempat', v)} />
                  <Input label="Waktu" value={selected.waktu} onChange={(v) => updateField('waktu', v)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Nominal (Rp)" type="number" value={selected.nominal} onChange={(v) => updateField('nominal', Number(v) || 0)} />
                  <Input label="Harga Satuan (Rp)" type="number" value={selected.hargaSatuan} onChange={(v) => updateField('hargaSatuan', Number(v) || 0)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Jumlah Peserta" type="number" value={selected.jumlahPeserta} onChange={(v) => updateField('jumlahPeserta', Number(v) || 0)} />
                  <Input label="Volume / Orang" type="number" value={selected.volumePerOrang} onChange={(v) => updateField('volumePerOrang', Number(v) || 0)} />
                </div>
                <Input label="Nama Tamu / Narasumber" value={selected.namaTamu} onChange={(v) => updateField('namaTamu', v)} />
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Resume (untuk lembar Resume Rapat)
                  <textarea rows={4} value={selected.resume || ''} onChange={(e) => updateField('resume', e.target.value)}
                    className={`mt-1 ${FIELD}`} placeholder="Hasil rapat …" />
                </label>
                <p className="text-[10.5px] text-slate-500">Tersimpan otomatis di perangkat ini (<code>asik_meetings</code>). Peserta diambil dari Data Guru &amp; Tendik (yang Hadir).</p>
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
                <AsikDocPreview html={html} emptyText="Pilih atau tambah data konsumsi untuk melihat dokumen." />
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada data konsumsi. Klik <b>+ Tambah</b> untuk memulai.
            </div>
          )}
        </div>

        <div className="glass-surface p-lg rounded-2xl">
          <div className="flex items-start gap-sm">
            <span className="material-symbols-outlined text-primary text-lg">info</span>
            <div>
              <h4 className="font-label-md text-text-high mb-1">Tentang Modul Konsumsi</h4>
              <p className="text-text-low text-sm">
                Lima lembar dokumen mengikuti alur SPJ BOS Terpadu: Bukti Penerima, Daftar Hadir, Resume Rapat,
                Dokumentasi foto, dan Paket Lengkap — dirender dengan mesin cetak ASIK.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
