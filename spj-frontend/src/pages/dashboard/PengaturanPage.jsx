import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Topbar from '../../components/layout/Topbar'
import { useToast } from '../../components/ui/Toast'
import ThemeToggle from '../../components/ui/ThemeToggle'
import { useTheme } from '../../contexts/ThemeContext'

import PuterAkunManager from '../../components/ai/PuterAkunManager'
import storageHelper from '../../utils/storageHelper'
import { buildBackupPayload, downloadBackup, validateBackupText, applyBackup, resetAllData } from '../../asik-app/asikBackup'

export default function PengaturanPage() {
  const [params] = useSearchParams()
  const awal = params.get('tab')
  const [tab, setTab] = useState(
    ['profil', 'tampilan', 'akun-ai', 'master', 'web-services', 'backup', 'tentang'].includes(awal) ? awal : 'profil'
  )
  const [siplah, setSiplah] = useState(() => storageHelper.get('pbj_mode', 'non') === 'siplah')
  const [arbToken, setArbToken] = useState(() => storageHelper.get('arb_token', ''))
  const [showArbToken, setShowArbToken] = useState(false)
  const [arbSyncBusy, setArbSyncBusy] = useState(false)
  const backupInputRef = useRef(null)
  const { isDark, toggle } = useTheme()
  const toast = useToast()

  const handleBackup = () => {
    try {
      const name = downloadBackup(buildBackupPayload(storageHelper.getAll()))
      toast.success(`Backup dibuat: ${name}`)
    } catch (err) {
      toast.error(`Backup gagal: ${err?.message || err}`)
    }
  }

  const handleRestore = async (event) => {
    const file = event.target?.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const check = validateBackupText(await file.text())
      if (!check.ok) { toast.error(check.reason); return }
      if (!window.confirm(`Terapkan backup?\n\n${check.keys.length} key akan ditimpa. Key lain tidak dihapus.`)) return
      const { written, failedKeys } = applyBackup(check.payload, storageHelper)
      if (failedKeys.length) toast.warning(`Restore parsial: ${written} key ditulis; gagal menyimpan ${failedKeys.length}: ${failedKeys.join(', ')}.`)
      else toast.success(`Restore selesai: ${written} key ditulis ulang.`)
    } catch (err) {
      toast.error(`Restore gagal: ${err?.message || err}`)
    }
  }

  const handleReset = () => {
    if (!window.confirm('RESET semua data sekolah, BKU, dokumen, dan master PTK?\n\nTindakan ini tidak dapat dibatalkan. Login tetap dipertahankan.')) return
    if (!window.confirm('Konfirmasi kedua: yakin dihapus semua? (Backup dulu lewat tombol Backup)')) return
    try {
      const { removed, failedKeys } = resetAllData(storageHelper)
      if (failedKeys.length) toast.warning(`Reset parsial: ${removed} key dihapus; gagal menghapus ${failedKeys.length}: ${failedKeys.join(', ')}.`)
      else toast.success(`Reset selesai: ${removed} key dihapus.`)
    } catch (err) {
      toast.error(`Reset gagal: ${err?.message || err}`)
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Topbar title="Pengaturan" subtitle="Konfigurasi aplikasi" />

      <div className="p-lg space-y-lg flex-1">
        {/* Tab Navigation */}
        <div className="flex flex-wrap gap-sm border-b border-outline-variant pb-md">
          {[
            { id: 'profil', label: 'Profil Sekolah', icon: 'school' },
            { id: 'tampilan', label: 'Tampilan', icon: 'contrast' },
            { id: 'akun-ai', label: 'Akun AI', icon: 'manage_accounts' },
            { id: 'master', label: 'Data Master', icon: 'database' },

            { id: 'web-services', label: 'Web Services', icon: 'cloud_sync' },
            { id: 'backup', label: 'Backup & Restore', icon: 'backup' },
            { id: 'tentang', label: 'Tentang', icon: 'info' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-sm px-lg py-2 rounded-lg font-label-md transition-all ${tab === t.id ? 'bg-primary text-on-primary shadow-md' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
            >
              <span className="material-symbols-outlined text-lg">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {tab === 'profil' && (
          <div className="glass-surface p-lg rounded-2xl space-y-md">
            <h3 className="font-headline-sm text-headline-sm font-bold text-text-high flex items-center gap-sm">
              <span className="material-symbols-outlined text-primary">school</span> Profil Sekolah
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="space-y-xs">
                <label className="font-label-md text-text-high">Tahun Anggaran</label>
                <select className="w-full px-md py-2 bg-white dark:bg-slate-900 border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none">
                  <option>2025</option><option>2024</option><option>2023</option>
                </select>
              </div>
              <div className="space-y-xs">
                <label className="font-label-md text-text-high">Semester</label>
                <select className="w-full px-md py-2 bg-white dark:bg-slate-900 border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none">
                  <option>Semester 1 (Ganjil)</option><option>Semester 2 (Genap)</option>
                </select>
              </div>
            </div>
            <button onClick={() => toast.success('Pengaturan profil disimpan')} className="flex items-center gap-sm bg-primary text-on-primary px-lg py-2 rounded-lg shadow-md transition-all active:scale-95 font-label-md">
              <span className="material-symbols-outlined">save</span> Simpan
            </button>
          </div>
        )}

        {tab === 'tampilan' && (
          <div className="glass-surface p-lg rounded-2xl space-y-md">
            <h3 className="font-headline-sm text-headline-sm font-bold text-text-high flex items-center gap-sm">
              <span className="material-symbols-outlined text-primary">contrast</span> Tampilan
            </h3>
            <div className="flex items-center justify-between p-md bg-surface-container-low rounded-xl">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-slate-800 text-yellow-400' : 'bg-amber-100 text-amber-600'}`}>
                  <span className="material-symbols-outlined">{isDark ? 'dark_mode' : 'light_mode'}</span>
                </div>
                <div>
                  <p className="font-label-md text-text-high">{isDark ? 'Mode Gelap' : 'Mode Terang'}</p>
                  <p className="text-text-low text-sm">{isDark ? 'Nyaman di mata saat malam hari' : 'Cerah dan jelas untuk siang hari'}</p>
                </div>
              </div>
              <ThemeToggle variant="icon" />
            </div>
        <div className="grid grid-cols-2 gap-md">
              <button onClick={() => { if (isDark) toggle(); toast.success('Mode terang diaktifkan') }} className={`p-4 rounded-xl border-2 transition-all text-left ${!isDark ? 'border-primary bg-primary/5' : 'border-outline-variant hover:border-primary/30'}`}>
                <div className="w-full h-20 bg-gradient-to-br from-slate-50 to-white rounded-lg border border-slate-200 dark:border-transparent mb-3" />
                <p className="font-semibold text-sm text-text-high">Terang</p>
                <p className="text-xs text-text-low">Background putih, kontras tinggi</p>
              </button>
              <button onClick={() => { if (!isDark) toggle(); toast.success('Mode gelap diaktifkan') }} className={`p-4 rounded-xl border-2 transition-all text-left ${isDark ? 'border-primary bg-primary/10' : 'border-outline-variant hover:border-primary/30'}`}>
                <div className="w-full h-20 bg-gradient-to-br from-slate-900 to-slate-800 rounded-lg border border-slate-700 mb-3" />
                <p className="font-semibold text-sm text-text-high">Gelap</p>
                <p className="text-xs text-text-low">Background gelap, hemat mata</p>
              </button>
            </div>
            <p className="text-xs text-text-low flex items-center gap-1"><span className="material-symbols-outlined text-sm">info</span> Tema tersimpan otomatis dan mengikuti pengaturan sistem jika belum dipilih.</p>
          </div>
        )}
        {tab === 'akun-ai' && <PuterAkunManager variant="page" />}

        {tab === 'master' && (
          <div className="glass-surface p-lg rounded-2xl space-y-md">
            <h3 className="font-headline-sm text-headline-sm font-bold text-text-high flex items-center gap-sm">
              <span className="material-symbols-outlined text-primary">database</span> Data Master
            </h3>
            <div className="flex items-center justify-between p-md bg-surface-container-low rounded-lg">
              <div>
                <p className="font-label-md text-text-high">Mode SIPLAH</p>
                <p className="text-text-low text-sm">Aktifkan jika sekolah menggunakan sistem SIPLAH untuk pengadaan</p>
              </div>
              <button
                onClick={() => {
                  const next = siplah ? 'non' : 'siplah'
                  if (!storageHelper.set('pbj_mode', next)) {
                    toast.error('Mode SIPLAH gagal disimpan. Periksa ruang penyimpanan perangkat.')
                    return
                  }
                  setSiplah(next === 'siplah')
                  toast.success(next === 'siplah' ? 'Mode SIPLAH diaktifkan' : 'Mode Non-SIPLAH diaktifkan')
                }}
                className={`w-14 h-7 rounded-full transition-colors relative ${siplah ? 'bg-primary' : 'bg-outline-variant'}`}
              >
                <span className={`absolute top-0.5 w-6 h-6 bg-white dark:bg-slate-900 rounded-full shadow transition-transform ${siplah ? 'translate-x-7' : 'translate-x-0.5'}`}></span>
              </button>
            </div>
          </div>
        )}


        {tab === 'web-services' && (
          <div className="glass-surface p-lg rounded-2xl space-y-md">
            <h3 className="font-headline-sm text-headline-sm font-bold text-text-high flex items-center gap-sm">
              <span className="material-symbols-outlined text-primary">cloud_sync</span> Web Services
            </h3>
            <p className="text-sm text-text-low">Hubungkan ASIK dengan layanan ARB (Anggaran Rencana Belanja) untuk menarik data perencanaan.</p>
            <div className="space-y-xs">
              <label htmlFor="arb-token" className="font-label-md text-text-high">Token ARB</label>
              <div className="flex gap-sm">
                <input
                  id="arb-token"
                  type={showArbToken ? 'text' : 'password'}
                  autoComplete="off"
                  value={arbToken}
                  onChange={(event) => setArbToken(event.target.value)}
                  placeholder="Tempel token akses ARB"
                  className="flex-1 min-w-0 px-md py-2 bg-white dark:bg-slate-900 border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
                <button type="button" onClick={() => setShowArbToken((value) => !value)} className="px-md py-2 border border-outline-variant rounded-lg" aria-label={showArbToken ? 'Sembunyikan token ARB' : 'Tampilkan token ARB'}>
                  <span className="material-symbols-outlined">{showArbToken ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
              <p className="text-xs text-text-low">Token disimpan pada browser/perangkat ini. Jangan gunakan token produksi sebelum koneksi API ARB dan kebijakan penyimpanannya disepakati.</p>
            </div>
            <div className="flex flex-wrap gap-sm">
              <button
                type="button"
                onClick={() => {
                  const value = arbToken.trim()
                  if (!value) {
                    storageHelper.remove('arb_token')
                    setArbToken('')
                    toast.info('Token ARB dihapus dari perangkat ini')
                    return
                  }
                  if (!storageHelper.set('arb_token', value)) {
                    toast.error('Token gagal disimpan. Periksa ruang penyimpanan perangkat.')
                    return
                  }
                  setArbToken(value)
                  toast.success('Token ARB disimpan pada perangkat ini')
                }}
                className="flex items-center gap-sm bg-primary text-on-primary px-lg py-2 rounded-lg shadow-md font-label-md"
              >
                <span className="material-symbols-outlined">save</span> Simpan Token
              </button>
              <button
                type="button"
                disabled={arbSyncBusy}
                onClick={() => {
                  if (!storageHelper.get('arb_token')) {
                    toast.error('Simpan token ARB terlebih dahulu.')
                    return
                  }
                  setArbSyncBusy(true)
                  toast.warning('Sinkronisasi ARB belum aktif: endpoint dan format data resmi ARB belum dikonfigurasi.')
                  setArbSyncBusy(false)
                }}
                className="flex items-center gap-sm border border-primary/30 text-primary px-lg py-2 rounded-lg font-label-md disabled:opacity-60"
              >
                <span className="material-symbols-outlined">{arbSyncBusy ? 'sync' : 'sync_alt'}</span> Sync dari ARB
              </button>
            </div>
            <p className="text-xs text-text-low">Sinkronisasi belum melakukan permintaan jaringan atau mengubah data ASIK. Perlu URL API, autentikasi, dan skema payload dari pengelola ARB sebelum fitur tarik data diaktifkan.</p>
          </div>
        )}

        {tab === 'backup' && (
          <div className="glass-surface p-lg rounded-2xl space-y-md">
            <h3 className="font-headline-sm text-headline-sm font-bold text-text-high flex items-center gap-sm">
              <span className="material-symbols-outlined text-primary">backup</span> Backup & Restore
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <button onClick={handleBackup} className="flex items-center gap-md p-lg bg-surface-container-low rounded-xl hover:bg-surface-container-high transition-colors text-left">
                <span className="material-symbols-outlined text-primary text-3xl">download</span>
                <div>
                  <p className="font-label-md text-text-high">Export Semua Data</p>
                  <p className="text-text-low text-sm">Download seluruh data sekolah + dokumen (.json)</p>
                </div>
              </button>
              <button onClick={() => backupInputRef.current?.click()} className="flex items-center gap-md p-lg bg-surface-container-low rounded-xl hover:bg-surface-container-high transition-colors text-left">
                <span className="material-symbols-outlined text-primary text-3xl">upload</span>
                <div>
                  <p className="font-label-md text-text-high">Import Data</p>
                  <p className="text-text-low text-sm">Upload file backup sebelumnya (.json)</p>
                </div>
              </button>
              <button onClick={() => toast.warning('Fitur export BKU akan segera tersedia')} className="flex items-center gap-md p-lg bg-surface-container-low rounded-xl hover:bg-surface-container-high transition-colors text-left">
                <span className="material-symbols-outlined text-primary text-3xl">table_view</span>
                <div>
                  <p className="font-label-md text-text-high">Export BKU Saja</p>
                  <p className="text-text-low text-sm">Download data BKU per periode (.xlsx)</p>
                </div>
              </button>
              <button onClick={handleReset} className="flex items-center gap-md p-lg bg-red-50 rounded-xl hover:bg-red-100 transition-colors text-left">
                <span className="material-symbols-outlined text-danger text-3xl">delete_forever</span>
                <div>
                  <p className="font-label-md text-danger">Reset Semua Data</p>
                  <p className="text-red-400 text-sm">Hapus semua data (tidak dapat dibatalkan)</p>
                </div>
              </button>
            </div>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleRestore}
              aria-hidden="true"
              tabIndex={-1}
            />
          </div>
        )}

        {tab === 'tentang' && (
          <div className="glass-surface p-lg rounded-2xl space-y-md">
            <h3 className="font-headline-sm text-headline-sm font-bold text-text-high flex items-center gap-sm">
              <span className="material-symbols-outlined text-primary">info</span> Tentang Aplikasi
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between py-2 border-b border-outline-variant">
                <span className="text-text-low">Nama Aplikasi</span>
                <span className="font-label-md text-text-high">Administrasi Sistem Keuangan</span>
              </div>
              <div className="flex justify-between py-2 border-b border-outline-variant">
                <span className="text-text-low">Versi</span>
                <span className="font-label-md text-text-high">1.0.0</span>
              </div>
              <div className="flex justify-between py-2 border-b border-outline-variant">
                <span className="text-text-low">Tech Stack</span>
                <span className="font-label-md text-text-high">React + Vite + Tailwind CSS</span>
              </div>
              <div className="flex justify-between py-2 border-b border-outline-variant">
                <span className="text-text-low">Developer</span>
                <span className="font-label-md text-text-high">Tim IT Pendidikan</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-text-low">Tahun</span>
                <span className="font-label-md text-text-high">2025</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
