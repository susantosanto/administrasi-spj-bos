/**
 * Dashboard Layout — Responsive Design 2026
 * Mobile: overlay sidebar, Desktop: push sidebar
 */
import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'
import { SidebarProvider, useSidebar } from '../contexts/SidebarContext'
import { useTheme } from '../contexts/ThemeContext'
import { seedMockData } from '../data/mockData'
import storageHelper from '../utils/storageHelper'
import { licenseService } from '../services/licenseService'
import TrialMiniBanner from '../components/ui/TrialMiniBanner'
import AsikCommandPalette from '../components/asik/AsikCommandPalette'

function DashboardContent() {
  const { isOpen, isMobile } = useSidebar()
  const { isDark } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    const openPalette = () => setPaletteOpen(true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('open-command-palette', openPalette)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('open-command-palette', openPalette)
    }
  }, [])

  useEffect(() => {
    storageHelper.ensureSchemaVersion()
    seedMockData()
    // Refresh status lisensi saat masuk dashboard (REPLACES perlu klik manual)
    licenseService.refresh()
    const iv = setInterval(() => licenseService.refresh(), 15 * 60 * 1000)
    return () => clearInterval(iv)
  }, [])

  return (
    <div
      className="flex min-h-screen relative"
      style={{ backgroundColor: 'var(--color-background)' }}
    >
      {/* Batik — Capitalia-combine: drift halus 0.05 agar dense card tetap pop */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div
          className="absolute inset-x-0 -inset-y-[360px] animate-batik-drift"
          style={{
            backgroundImage: "url('/floral-pattern.jpg')",
            backgroundSize: "360px 360px",
            backgroundRepeat: "repeat",
            opacity: isDark ? 0.18 : 0.24,
            mixBlendMode: isDark ? "normal" : "multiply",
            animationDuration: '70s',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-transparent dark:from-transparent dark:via-transparent" />
      </div>
      <Sidebar />
      {/* Mini banner trial mengambang draggable — khusus TRIAL, hilang saat berbayar */}
      <TrialMiniBanner variant="floating" />
      <main
        className={`min-w-0 flex-1 flex flex-col min-h-screen relative z-10 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          !isMobile ? (isOpen ? 'min-[900px]:ml-[264px]' : 'min-[900px]:ml-[108px]') : 'ml-0'
        }`}
      >
        <div key={location.pathname} className="page-transition flex-1 flex flex-col">
          <Outlet />
        </div>
      </main>
      <AsikCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  )
}

export default function DashboardLayout() {
  return (
    <SidebarProvider>
      <DashboardContent />
    </SidebarProvider>
  )
}
