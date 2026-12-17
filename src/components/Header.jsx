import { Download, Upload, FileJson, FileText, LogOut, User, BarChart3, Layers, LayoutDashboard, Users, UsersRound } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { exportJSON, exportCSV } from '../utils/helpers.js'
import { useState, useRef } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from './ThemeToggle.jsx'

export default function Header({
  assignments,
  currentCount = null,
  onImport,
  disabled = false,
}) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const fileInputRef = useRef(null)

  function handleImport(e) {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result)
        if (Array.isArray(data)) onImport(data)
        else alert('Invalid file format. Expected a JSON array.')
      } catch {
        alert('Failed to parse JSON file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await logout()
    } finally {
      setLoggingOut(false)
    }
  }

  const navLink = (to, label, Icon) => {
    const active = location.pathname === to
    return (
      <Link
        to={to}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${
          active
            ? 'border-[var(--color-ink)] text-[var(--color-ink)]'
            : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink)]'
        }`}
      >
        <Icon size={14} />
        <span className="hidden sm:inline">{label}</span>
      </Link>
    )
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[color-mix(in_oklab,var(--color-bg)_86%,transparent)] backdrop-blur-md">
      <div className="max-w-screen-2xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-6 min-w-0">
          <Link to="/" className="flex items-baseline gap-2 min-w-0 shrink-0">
            <span className="brand-word text-xl sm:text-2xl text-[var(--color-ink)] truncate">AssignTrack</span>
            <span className="hidden md:inline text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-mute)]">
              Desk
            </span>
          </Link>
          <nav className="hidden sm:flex items-center gap-1 border-b border-transparent h-14 sm:h-16">
            {navLink('/', 'Board', LayoutDashboard)}
            {navLink('/modules', 'Modules', Layers)}
            {navLink('/clients', 'Clients', Users)}
            {navLink('/groups', 'Groups', UsersRound)}
            {navLink('/analytics', 'Analytics', BarChart3)}
          </nav>
        </div>

        <div className="scroll-x flex items-center gap-1.5 min-w-0">
          <p className="hidden lg:block text-xs text-[var(--color-mute)] mr-2 tabular-nums whitespace-nowrap">
            {currentCount != null
              ? `${currentCount} open · ${assignments.length} total`
              : `${assignments.length} records`}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImport}
          />

          <div className="sm:hidden flex items-center gap-1">
            {navLink('/modules', 'Modules', Layers)}
            {navLink('/clients', 'Clients', Users)}
            {navLink('/groups', 'Groups', UsersRound)}
            {navLink('/analytics', 'Analytics', BarChart3)}
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className="btn-ghost"
            title="Import JSON"
          >
            <Upload size={14} />
            <span className="hidden md:inline">Import</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu((v) => !v)}
              className="btn-ghost"
            >
              <Download size={14} />
              <span className="hidden md:inline">Export</span>
            </button>
            {showExportMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} />
                <div className="absolute right-0 top-full mt-1.5 z-20 w-48 panel rounded-xl overflow-hidden shadow-lg shadow-black/10">
                  <button
                    type="button"
                    onClick={() => {
                      exportJSON(assignments)
                      setShowExportMenu(false)
                    }}
                    className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm text-[var(--color-ink)] hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)]"
                  >
                    <FileJson size={15} className="text-[var(--color-info)]" />
                    JSON
                    <span className="ml-auto text-[10px] text-[var(--color-mute)]">all</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportCSV(assignments)
                      setShowExportMenu(false)
                    }}
                    className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm text-[var(--color-ink)] hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)]"
                  >
                    <FileText size={15} className="text-[var(--color-signal)]" />
                    CSV
                    <span className="ml-auto text-[10px] text-[var(--color-mute)]">all</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="hidden xl:flex items-center gap-2 px-2.5 py-1.5 max-w-[180px] text-xs text-[var(--color-mute)]">
            <User size={13} className="shrink-0" />
            <span className="truncate">{user?.displayName || user?.email || 'Signed in'}</span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="btn-ghost !text-[var(--color-danger)] !border-[color-mix(in_oklab,var(--color-danger)_35%,var(--color-line))]"
            title="Sign out"
          >
            <LogOut size={14} />
            <span className="hidden md:inline">{loggingOut ? '…' : 'Logout'}</span>
          </button>

          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
