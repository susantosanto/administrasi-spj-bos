/**
 * Sidebar — ASIK
 * Desktop: rail 76 px (default tertutup) ↔ 232 px. Mobile: drawer overlay.
 * Ikon: Material Symbols (satu sistem). Tooltip saat rail tertutup dirender lewat portal agar tidak terpotong.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useNavigate } from 'react-router-dom'
import { useSidebar } from '../../contexts/SidebarContext'
import BrandedLoader from '../ui/BrandedLoader'
import storageHelper from '../../utils/storageHelper'
import { useLicenseStatus } from '../../services/licenseService'

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const MENU_DASHBOARD = { label: 'Dashboard', icon: 'dashboard', path: '/dashboard' }

const MENU_GROUPS = [
  {
    label: 'DATA SEKOLAH',
    items: [
      { label: 'Data Sekolah', icon: 'school', path: '/dashboard/data-sekolah' },
      { label: 'Data Guru & Tendik', icon: 'groups', path: '/dashboard/data-guru' },
      { label: 'Data BKU', icon: 'wallet', path: '/dashboard/bku' },
    ],
  },
  {
    label: 'DOKUMEN',
    items: [
      { label: 'Dokumen LPJ', icon: 'description', path: '/dashboard/dokumen-lpj' },
      { label: 'Dokumen Kelengkapan', icon: 'folder_open', path: '/dashboard/dokumen-kelengkapan' },
      { label: 'Daya Serap 12 Komponen', icon: 'donut_small', path: '/dashboard/daya-serap' },
      { label: 'Analitik & Tindak Lanjut', icon: 'query_stats', path: '/dashboard/analitik' },
      { label: 'Nomor Surat', icon: 'tag', path: '/dashboard/nomor-surat' },
    ],
  },
  {
    label: 'TRANSAKSI',
    items: [
      { label: 'Konsumsi Kegiatan', icon: 'restaurant', path: '/dashboard/konsumsi' },
      { label: 'Honor & Upah', icon: 'payments', path: '/dashboard/honor' },
      { label: 'Transpor & SPPD', icon: 'flight_takeoff', path: '/dashboard/transpor' },
    ],
  },
  {
    label: 'CATATAN',
    items: [{ label: 'Catatan', icon: 'note', path: '/dashboard/catatan' }],
  },
  {
    label: 'REFERENSI',
    items: [{ label: 'Kode Referensi', icon: 'menu_book', path: '/dashboard/kode-referensi' }],
  },
]

const BOTTOM_ITEMS = [{ label: 'Pengaturan', icon: 'settings', path: '/dashboard/pengaturan' }]

const ALL_GROUP_KEYS = Object.fromEntries(MENU_GROUPS.map((g) => [g.label, true]))

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function Sidebar() {
  const navigate = useNavigate()
  const { isOpen, isMobile, close, toggle } = useSidebar()
  const isExpanded = isMobile || isOpen
  const lic = useLicenseStatus()
  const brandLabel = (lic.schoolName || '').toUpperCase() || 'ADMINISTRASI SISTEM KEUANGAN'
  const asideRef = useRef(null)
  const [tip, setTip] = useState(null)

  const currentUser = storageHelper.get('auth_user', {})
  const userName = currentUser.name || 'Operator'
  const userInitials = userName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const [expanded, setExpanded] = useState(() => ({ ...ALL_GROUP_KEYS }))
  const toggleGroup = (label) => setExpanded((prev) => ({ ...prev, [label]: !prev[label] }))

  useEffect(() => {
    if (isMobile && isOpen) setExpanded({ ...ALL_GROUP_KEYS })
  }, [isMobile, isOpen])

  // Tooltip hanya untuk rail tertutup; hilang saat sidebar dibuka.
  useEffect(() => {
    if (isExpanded) setTip(null)
  }, [isExpanded])

  // Desktop: klik di luar atau Escape menutup sidebar. Mobile memakai overlay.
  useEffect(() => {
    if (!isExpanded) return
    const onPointerDown = (e) => {
      if (!isMobile && asideRef.current && !asideRef.current.contains(e.target)) close()
    }
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [isExpanded, isMobile, close])

  // Logout → loader ASIK (fullscreen) dulu, lalu fade-out, baru bersihkan & keluar.
  const [logoutStage, setLogoutStage] = useState(null) // null | 'show' | 'exit'
  const handleLogout = () => {
    if (logoutStage) return
    setLogoutStage('show')
    setTimeout(() => {
      setLogoutStage('exit')
      setTimeout(() => {
        storageHelper.remove('auth')
        storageHelper.remove('auth_user')
        storageHelper.remove('auth_token')
        navigate('/')
      }, 320)
    }, 850)
  }

  // Tutup drawer saat berpindah halaman (mobile saja)
  const handleNavClick = () => {
    if (isMobile) close()
  }

  const showTip = (e, label) => {
    if (isExpanded) return
    const r = e.currentTarget.getBoundingClientRect()
    setTip({ label, top: r.top + r.height / 2, left: r.right + 12 })
  }
  const hideTip = () => setTip(null)

  const tipProps = (label) => ({
    onMouseEnter: (e) => showTip(e, label),
    onMouseLeave: hideTip,
    onFocus: (e) => showTip(e, label),
    onBlur: hideTip,
  })

  const renderLink = (item, end = false) => {
    const iconName = item.icon
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={end}
        onClick={handleNavClick}
        aria-label={item.label}
        {...tipProps(item.label)}
        className={({ isActive }) =>
          `group relative flex min-h-[44px] items-center ${isExpanded ? 'gap-3 px-3' : 'justify-center px-0'} py-2.5 rounded-xl transition-colors duration-200 ${
            isActive ? 'bg-white/18 text-white shadow-[0_6px_18px_rgba(2,20,60,0.22)]' : 'text-white/70 hover:bg-white/10 hover:text-white'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-white rounded-r-full" />}
            <span
              aria-hidden="true"
              className={`material-symbols-outlined text-[20px] leading-[20px] shrink-0 transition-colors duration-200 ${
                isActive ? 'text-white' : 'text-white/60 group-hover:text-white'
              }`}
            >
              {iconName}
            </span>
            {isExpanded && (
              <span className={`truncate text-[13px] ${isActive ? 'font-semibold' : 'font-medium'}`}>{item.label}</span>
            )}
          </>
        )}
      </NavLink>
    )
  }

  // Toggle buka/tutup kini menempel di kepala Sidebar (sebelah logo/brand).

  return (
    <>
      {/* OVERLAY — mobile only */}
      {isMobile && isOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 transition-opacity duration-300" onClick={close} />
      )}

      <aside
        ref={asideRef}
        data-collapsed={!isExpanded}
        className={`dashboard-sidebar fixed left-4 top-4 bottom-4 z-50 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isMobile
            ? `w-[calc(100vw-2rem)] max-w-[260px] ${isOpen ? 'translate-x-0 opacity-100' : '-translate-x-[calc(100%+1rem)] opacity-0 pointer-events-none'}`
            : isOpen
              ? 'w-[232px]'
              : 'w-[76px]'
        }`}
      >
        <div className={`sidebar-panel relative w-full h-full rounded-3xl border border-white/10 shadow-[0_18px_54px_rgba(2,20,60,0.32)] flex flex-col ${!isMobile && !isOpen ? 'overflow-visible' : 'overflow-hidden'}`}>
          <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none" aria-hidden="true">
            <div className="sidebar-batik absolute inset-0" />
            <div className="absolute top-0 right-0 w-52 h-52 bg-gradient-to-br from-white/12 to-transparent rounded-full blur-3xl" />
          </div>
          {/* LOGO + toggle menu (satu-satunya kontrol buka/tutup sidebar) */}
          <div className={`relative pt-6 pb-4 ${isExpanded ? 'px-5' : 'px-1.5'}`}>
            <div className={`flex items-center ${isExpanded ? 'gap-3' : 'justify-center'}`}>
              <div className="relative">
                <div className="absolute -inset-1 rounded-xl bg-white/25 blur-md" aria-hidden="true" />
                <div className={`${isExpanded ? 'w-16' : 'w-10'} relative h-8 rounded-lg bg-white/95 flex items-center justify-center shadow-sm px-1.5`}>
                  <img src="/asik-logo.png" alt="ASIK" className="h-5 w-full object-contain" draggable="false" />
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-blue-300 rounded-full border-2 border-white/80" aria-hidden="true" />
              </div>
              {isExpanded && (
                <div className="flex-1 min-w-0">
                  <h1 className="text-[13px] font-bold text-white tracking-tight leading-tight break-words">{brandLabel}</h1>
                </div>
              )}
              {isExpanded && (
                <button
                  type="button"
                  onClick={toggle}
                  className="shrink-0 w-9 h-9 grid place-items-center rounded-xl text-white/70 hover:text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70 transition-colors"
                  title="Tutup menu"
                  aria-label="Tutup menu"
                  aria-expanded={isExpanded}
                >
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
                </button>
              )}
            </div>
            {!isExpanded && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={toggle}
                  className="w-10 h-10 grid place-items-center rounded-xl text-white/70 hover:text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70 transition-colors"
                  title="Buka menu"
                  aria-label="Buka menu"
                  aria-expanded={false}
                >
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">menu</span>
                </button>
              </div>
            )}
          </div>


          {/* MENU */}
          <nav aria-label="Navigasi dashboard" className="sidebar-nav flex-1 min-h-0 px-3 pt-3 pb-2 space-y-3 overflow-y-auto">
            {renderLink(MENU_DASHBOARD, true)}

            <div className={`relative mx-3 ${isExpanded ? '' : 'hidden'}`} aria-hidden="true">
              <div className="h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            </div>

            {MENU_GROUPS.map((group, groupIdx) => (
              <div key={group.label} className={groupIdx > 0 ? 'mt-1' : ''}>
                {isExpanded && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={expanded[group.label]}
                    className="w-full min-h-[36px] flex items-center justify-between px-3 mb-1 cursor-pointer"
                  >
                    <span className="text-xs font-bold text-blue-100/70 uppercase tracking-[0.12em]">{group.label}</span>
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-sm text-white/60 transition-transform duration-200"
                      style={{ transform: expanded[group.label] ? 'rotate(0deg)' : 'rotate(-90deg)' }}
                    >
                      expand_more
                    </span>
                  </button>
                )}

                {(expanded[group.label] || !isExpanded) && (
                  <div className="space-y-1">{group.items.map((item) => renderLink(item))}</div>
                )}
              </div>
            ))}
          </nav>

          {/* BOTTOM — profil, Pengaturan, Keluar */}
          <div className={`sidebar-bottom pb-4 space-y-1 ${isExpanded ? 'px-3' : 'px-1.5'}`}>
            <div className="h-px bg-gradient-to-r from-transparent via-white/20 to-transparent mb-3" aria-hidden="true" />

            <button
              type="button"
              onClick={() => { navigate('/dashboard/pengaturan'); handleNavClick() }}
              aria-label={`Profil ${userName}`}
              {...tipProps(userName)}
              className={`w-full min-h-[48px] flex items-center ${isExpanded ? 'gap-3 px-2.5' : 'justify-center'} rounded-xl text-left hover:bg-white/10 transition-colors`}
            >
              <span className="w-9 h-9 rounded-xl shrink-0 bg-white/20 text-white flex items-center justify-center text-xs font-bold" aria-hidden="true">
                {userInitials}
              </span>
              {isExpanded && (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-white">{userName}</span>
                  <span className="block truncate text-xs text-blue-100/70">{currentUser.role || 'Operator sekolah'}</span>
                </span>
              )}
            </button>

            {BOTTOM_ITEMS.map((item) => renderLink(item))}

            <button
              type="button"
              onClick={() => { handleNavClick(); handleLogout() }}
              aria-label="Keluar"
              {...tipProps('Keluar')}
              className={`group w-full min-h-[44px] flex items-center ${isExpanded ? 'gap-3 px-3' : 'justify-center'} py-2.5 rounded-xl text-white/70 hover:text-red-300 hover:bg-white/10 transition-colors duration-200`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] leading-[20px] shrink-0 text-white/60 group-hover:text-red-300 transition-colors">logout</span>
              {isExpanded && <span className="text-[13px] font-medium">Keluar</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Tooltip rail — portal ke body agar tidak terpotong overflow */}
      {tip && !isExpanded && createPortal(
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[60] -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white shadow-xl"
          style={{ top: tip.top, left: tip.left }}
        >
          {tip.label}
        </div>,
        document.body
      )}

      {logoutStage && createPortal(
        <BrandedLoader
          variant="fullscreen"
          title="Tunggu sebentar..."
          subtitle="Keluar dari aplikasi"
          exiting={logoutStage === 'exit'}
        />,
        document.body
      )}
    </>
  )
}
