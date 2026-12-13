// ASIK — Command Palette (Ctrl+K / ⌘K). ASIK glass premium.
// Sumber perintah: rute nyata app (App.jsx) + aksi dashboard. Pure UI; tidak menyentuh storage.
import React, { useEffect, useMemo, useRef, useState } from 'react'

export const ASIK_COMMANDS = [
  { id: 'home', label: 'Dashboard ASIK', hint: 'Ringkasan 5 blok + KPI', icon: 'dashboard', path: '/dashboard', group: 'Halaman' },
  { id: 'bku', label: 'BKU — Impor & Realisasi', hint: 'Unggah BKU ARKAS (Excel/PDF)', icon: 'upload_file', path: '/dashboard/bku', group: 'Halaman' },
  { id: 'lpj', label: 'Dokumen LPJ / SPJ', hint: 'Buat & cetak paket SPJ/LPJ', icon: 'description', path: '/dashboard/dokumen-lpj', group: 'Halaman' },
  { id: 'kelengkapan', label: 'Dokumen Kelengkapan', hint: 'SIPLAH, KAS, Cover LPJ, Blanko', icon: 'folder_open', path: '/dashboard/dokumen-kelengkapan', group: 'Halaman' },
  { id: 'daya-serap', label: 'Daya Serap 12 Komponen', hint: 'Realisasi RKAS & BKU per komponen Juknis', icon: 'donut_small', path: '/dashboard/daya-serap', group: 'Halaman' },
  { id: 'realisasi', label: 'Realisasi Anggaran', hint: 'Pemakaian dana BOS/BOSP', icon: 'analytics', path: '/dashboard/realisasi', group: 'Halaman' },
  { id: 'konsumsi', label: 'Konsumsi Kegiatan', hint: 'Bukti penerima, daftar hadir, resume & dokumentasi', icon: 'restaurant', path: '/dashboard/konsumsi', group: 'Halaman' },
  { id: 'honor', label: 'Honor & Upah', hint: 'Honor guru, tukang, ekskul & kuota', icon: 'payments', path: '/dashboard/honor', group: 'Halaman' },
  { id: 'transpor', label: 'Transpor & SPPD', hint: 'Perjalanan dinas & rekap pajak', icon: 'flight_takeoff', path: '/dashboard/transpor', group: 'Halaman' },
  { id: 'instrumen', label: 'Instrumen BOS', hint: 'Matriks & instrumen', icon: 'checklist', path: '/dashboard/instrumen', group: 'Halaman' },
  { id: 'sekolah', label: 'Data Sekolah & Kop', hint: 'Identitas, logo, rekening', icon: 'school', path: '/dashboard/data-sekolah', group: 'Master' },
  { id: 'pejabat', label: 'Pejabat Penandatangan', hint: 'Kepala Sekolah, Bendahara, dst.', icon: 'badge', path: '/dashboard/pejabat-sekolah', group: 'Master' },
  { id: 'guru', label: 'Master Guru & Tendik', hint: 'PTK, NIP, jabatan', icon: 'groups', path: '/dashboard/data-guru', group: 'Master' },
  { id: 'nomor', label: 'Nomor Surat', hint: 'Counter & format nomor', icon: 'pin', path: '/dashboard/nomor-surat', group: 'Master' },
  { id: 'template', label: 'Template Surat', hint: 'Template & blok dokumen', icon: 'draft', path: '/dashboard/template-surat', group: 'Master' },
  { id: 'referensi', label: 'Referensi Kode ARKAS', hint: 'Kode rekening & kegiatan', icon: 'menu_book', path: '/dashboard/kode-referensi', group: 'Master' },
  { id: 'catatan', label: 'Catatan', hint: 'Notulen & catatan kerja', icon: 'edit_note', path: '/dashboard/catatan', group: 'Master' },
  { id: 'pengaturan', label: 'Pengaturan & Backup', hint: 'Profil, lisensi, backup/restore', icon: 'settings', path: '/dashboard/pengaturan', group: 'Sistem' },
]

function score(q, cmd) {
  if (!q) return 1
  const s = q.toLowerCase()
  const hay = `${cmd.label} ${cmd.hint} ${cmd.id}`.toLowerCase()
  if (hay.includes(s)) return 100 - hay.indexOf(s)
  // subsequence longgar
  let i = 0
  for (const ch of hay) { if (ch === s[i]) i++; if (i === s.length) break }
  return i === s.length ? 10 : 0
}

export function AsikCommandPalette({ open, onClose, onNavigate = () => {} }) {
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const results = useMemo(() => {
    return ASIK_COMMANDS
      .map((c) => ({ c, s: score(q, c) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.c)
  }, [q])

  useEffect(() => {
    if (open) { setQ(''); setIdx(0); setTimeout(() => inputRef.current?.focus(), 10) }
  }, [open])

  useEffect(() => { setIdx(0) }, [q])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector('[data-active="true"]')
    el?.scrollIntoView({ block: 'nearest' })
  }, [idx, open, results.length])

  if (!open) return null

  const run = (cmd) => { if (!cmd) return; onNavigate(cmd.path); onClose() }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[idx]) }
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
  }

  let lastGroup = null

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Cari cepat">
      <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/40 dark:border-white/10 bg-white/85 dark:bg-slate-900/90 shadow-2xl">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200/70 dark:border-white/10">
          <span className="material-symbols-outlined text-slate-400 text-xl">search</span>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Cari halaman, BKU, dokumen…"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-slate-300 dark:border-white/15 text-slate-500">ESC</kbd>
        </div>
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto py-2">
          {results.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-slate-500">Tidak ada perintah yang cocok.</div>
          )}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null
            lastGroup = c.group
            return (
              <div key={c.id}>
                {header && <div className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{header}</div>}
                <button
                  type="button"
                  data-active={i === idx}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => run(c)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left ${i === idx ? 'bg-primary/10' : ''}`}
                >
                  <span className="material-symbols-outlined text-slate-500 text-lg">{c.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">{c.label}</span>
                    <span className="block text-[11px] text-slate-500 truncate">{c.hint}</span>
                  </span>
                  <span className="material-symbols-outlined text-slate-400 text-base">arrow_forward</span>
                </button>
              </div>
            )
          })}
        </div>
        <div className="px-4 py-2 border-t border-slate-200/70 dark:border-white/10 text-[10.5px] text-slate-500 flex gap-3">
          <span><kbd className="px-1 border rounded">↑↓</kbd> pilih</span>
          <span><kbd className="px-1 border rounded">Enter</kbd> buka</span>
          <span><kbd className="px-1 border rounded">Esc</kbd> tutup</span>
        </div>
      </div>
    </div>
  )
}

export default AsikCommandPalette
