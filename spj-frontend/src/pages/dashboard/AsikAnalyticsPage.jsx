import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Topbar from '../../components/layout/Topbar'
import AsikDashboard from '../../components/asik/AsikDashboard'
import AsikCommandPalette from '../../components/asik/AsikCommandPalette'
import storageHelper from '../../utils/storageHelper'
import { buildLiveAsikState } from '../../asik-app/liveState'

const MODULE_ROUTES = {
  spj: '/dashboard/dokumen-lpj',
  bku: '/dashboard/bku',
  konsumsi: '/dashboard/dokumen-lpj',
  honor: '/dashboard/dokumen-lpj',
  transpor: '/dashboard/realisasi',
  pendukung: '/dashboard/dokumen-kelengkapan',
  profil: '/dashboard/data-sekolah',
  home: '/dashboard',
}

export default function AsikAnalyticsPage() {
  const navigate = useNavigate()
  const [activeMonth, setActiveMonth] = useState('all')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const state = useMemo(() => {
    try { return buildLiveAsikState(storageHelper) } catch { return null }
  }, [])
  const months = useMemo(() => {
    const keys = new Set()
    ;(state?.bkuLedger ?? []).forEach((row) => { if (row.bulanKey) keys.add(row.bulanKey) })
    ;(state?.drafts ?? []).forEach((draft) => { if (draft.bulanKey) keys.add(draft.bulanKey) })
    return [...keys].sort()
  }, [state])

  const handleNavigate = (module) => {
    const path = MODULE_ROUTES[module]
    if (path) navigate(path)
  }

  return (
    <div className="flex flex-col min-h-screen bg-transparent">
      <Topbar title="Analitik & Tindak Lanjut" />
      <main className="p-4 sm:p-6 space-y-5 flex-1 max-w-[1600px] mx-auto w-full">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Administrasi Sistem Keuangan</p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">Analitik & Tindak Lanjut</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Pantau realisasi, kelengkapan, dan pekerjaan yang masih perlu diselesaikan.</p>
        </header>
        {state ? (
          <AsikDashboard
            state={state}
            activeMonth={activeMonth}
            months={months}
            onMonthChange={setActiveMonth}
            showHero={false}

            onNavigate={handleNavigate}
            onCommandPalette={() => setPaletteOpen(true)}
          />
        ) : (
          <div className="glass-surface rounded-2xl p-5 text-sm text-slate-500">Data analitik belum dapat dibaca. Periksa data sekolah dan BKU.</div>
        )}
      </main>
      <AsikCommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />
    </div>
  )
}
