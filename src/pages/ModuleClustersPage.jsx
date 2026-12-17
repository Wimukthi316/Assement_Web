import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Layers,
  Search,
  Users,
  FileText,
  ChevronDown,
  CheckCircle,
  Clock,
  Loader,
  Trash2,
  Bookmark,
} from 'lucide-react'
import { fetchAssignments, fetchModules, deleteModule } from '../services/api.js'
import {
  getModuleClusters,
  formatDate,
  formatCurrency,
  calcProfit,
  calcClientOwes,
} from '../utils/helpers.js'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import MobileBottomNav from '../components/MobileBottomNav.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { LoadingState, ErrorBanner } from '../components/StatusMessages.jsx'

const SCOPES = [
  { id: 'current', label: 'Current' },
  { id: 'history', label: 'History' },
  { id: 'all', label: 'All' },
]

const KINDS = [
  { id: 'all', label: 'All jobs' },
  { id: 'group', label: 'Group' },
  { id: 'individual', label: 'Individual' },
]

function StatusPill({ status }) {
  const styles = {
    Pending:
      'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25',
    'In Progress':
      'bg-[var(--color-info)]/12 text-blue-800 dark:text-blue-300 border-[var(--color-info)]/25',
    Completed:
      'bg-[var(--color-signal)]/12 text-teal-800 dark:text-emerald-300 border-[var(--color-signal)]/25',
  }
  const Icon =
    status === 'Completed' ? CheckCircle : status === 'In Progress' ? Loader : Clock
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
        styles[status] || 'bg-[var(--color-bg)] text-[var(--color-mute)] border-[var(--color-line)]'
      }`}
    >
      <Icon size={11} className={status === 'In Progress' ? 'animate-spin' : ''} />
      {status || '—'}
    </span>
  )
}

function ClientBlock({ client }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-b border-[var(--color-line)] last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-[color-mix(in_oklab,var(--color-ink)_3.5%,transparent)] transition-colors"
      >
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] text-[var(--color-mute)] transition-transform ${
            open ? 'rotate-0' : ''
          }`}
        >
          <ChevronDown
            size={15}
            className={`transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
            {client.clientName}
          </p>
          <p className="text-xs text-[var(--color-mute)] mt-0.5">
            {client.assignmentCount} assignment{client.assignmentCount !== 1 ? 's' : ''}
          </p>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-mute)]">
          <Users size={13} />
          Open
        </span>
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-4 pl-[3.25rem] sm:pl-[3.75rem] space-y-2 anim-fade">
          {client.assignments.map((a) => {
            const profit = calcProfit(a.clientPrice, a.subcontractorPrice)
            const dueLeft = calcClientOwes(
              a.clientPrice,
              a.clientAdvance,
              a.clientPaidStatus
            )
            const unpaid = dueLeft > 0
            return (
              <div
                key={a.id}
                className={`rounded-xl bg-[var(--color-bg)] border px-3.5 py-3 ${
                  unpaid
                    ? 'border-[color-mix(in_oklab,var(--color-danger)_40%,var(--color-line))]'
                    : 'border-[var(--color-line)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      {a.assignmentNumber || 'No assignment #'}
                    </p>
                    <p className="text-[11px] text-[var(--color-mute)] mt-1">
                      Due {formatDate(a.dueDate)}
                      {a.subcontractorIsSelf
                        ? ' · ME'
                        : a.subcontractorName
                          ? ` · ${a.subcontractorName}`
                          : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {unpaid && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300">
                        Unpaid
                      </span>
                    )}
                    <StatusPill status={a.assignmentStatus} />
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--color-mute)]">
                  <span>Client {formatCurrency(a.clientPrice)}</span>
                  <span
                    className={
                      unpaid
                        ? 'text-[var(--color-danger)] font-bold'
                        : 'text-[var(--color-signal)] font-semibold'
                    }
                  >
                    {unpaid ? 'Due left ' : 'Paid · '}
                    {formatCurrency(dueLeft)}
                  </span>
                  <span
                    className={
                      profit >= 0
                        ? 'text-[var(--color-signal)] font-semibold'
                        : 'text-[var(--color-danger)] font-semibold'
                    }
                  >
                    Profit {formatCurrency(profit)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function StatChip({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-mute)]">
        {label}
      </p>
      <p className="mt-1 text-lg font-bold tabular-nums text-[var(--color-ink)] leading-none">
        {value}
      </p>
    </div>
  )
}

export default function ModuleClustersPage() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [savedModules, setSavedModules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [scope, setScope] = useState('current')
  const [kind, setKind] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedCode, setSelectedCode] = useState(null)
  const [checkedCodes, setCheckedCodes] = useState(() => new Set())
  const [pendingDelete, setPendingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [data, mods] = await Promise.all([fetchAssignments(), fetchModules()])
      setAssignments(Array.isArray(data) ? data : [])
      setSavedModules(Array.isArray(mods) ? mods : [])
    } catch (err) {
      setError(err.message || 'Failed to load modules')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const savedByName = useMemo(() => {
    const map = new Map()
    for (const m of savedModules) {
      map.set((m.name || '').trim().toLowerCase(), m)
    }
    return map
  }, [savedModules])

  const clusters = useMemo(
    () => getModuleClusters(assignments, { scope, kind }),
    [assignments, scope, kind]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return clusters
    return clusters.filter((m) => m.moduleCode.toLowerCase().includes(q))
  }, [clusters, query])

  const overview = useMemo(() => {
    const clients = new Set()
    let assignmentCount = 0
    for (const m of clusters) {
      assignmentCount += m.assignmentCount
      for (const c of m.clients) clients.add(c.clientName.toLowerCase())
    }
    return {
      modules: clusters.length,
      clients: clients.size,
      assignments: assignmentCount,
    }
  }, [clusters])

  useEffect(() => {
    if (!selectedCode) return
    const stillThere = filtered.some(
      (m) => m.moduleCode.toLowerCase() === selectedCode.toLowerCase()
    )
    if (!stillThere) setSelectedCode(filtered[0]?.moduleCode || null)
  }, [filtered, selectedCode])

  useEffect(() => {
    if (selectedCode) return
    if (filtered.length > 0) setSelectedCode(filtered[0].moduleCode)
  }, [filtered, selectedCode])

  useEffect(() => {
    setCheckedCodes((prev) => {
      const alive = new Set(filtered.map((m) => m.moduleCode.toLowerCase()))
      let changed = false
      const next = new Set()
      for (const code of prev) {
        if (alive.has(code)) next.add(code)
        else changed = true
      }
      return changed ? next : prev
    })
  }, [filtered])

  const selected = useMemo(() => {
    if (!selectedCode) return null
    return (
      filtered.find((m) => m.moduleCode.toLowerCase() === selectedCode.toLowerCase()) ||
      null
    )
  }, [filtered, selectedCode])

  const checkedCount = checkedCodes.size
  const allFilteredChecked =
    filtered.length > 0 &&
    filtered.every((m) => checkedCodes.has(m.moduleCode.toLowerCase()))
  const someFilteredChecked = filtered.some((m) =>
    checkedCodes.has(m.moduleCode.toLowerCase())
  )

  function toggleChecked(code, e) {
    e?.stopPropagation()
    const key = code.toLowerCase()
    setCheckedCodes((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function toggleAllFiltered() {
    setCheckedCodes((prev) => {
      const next = new Set(prev)
      if (allFilteredChecked) {
        for (const m of filtered) next.delete(m.moduleCode.toLowerCase())
      } else {
        for (const m of filtered) next.add(m.moduleCode.toLowerCase())
      }
      return next
    })
  }

  const deletableSaved = useMemo(() => {
    const items = []
    for (const key of checkedCodes) {
      const saved = savedByName.get(key)
      if (saved) items.push(saved)
    }
    return items
  }, [checkedCodes, savedByName])

  async function confirmDeleteSaved() {
    if (deleting || deletableSaved.length === 0) return
    setDeleting(true)
    setError(null)
    const failed = []
    for (const m of deletableSaved) {
      try {
        await deleteModule(m.id)
      } catch {
        failed.push(m)
      }
    }
    setSavedModules((prev) => {
      const failedIds = new Set(failed.map((f) => f.id))
      const deletedIds = new Set(
        deletableSaved.filter((m) => !failedIds.has(m.id)).map((m) => m.id)
      )
      return prev.filter((m) => !deletedIds.has(m.id))
    })
    setCheckedCodes((prev) => {
      const next = new Set(prev)
      for (const m of deletableSaved) {
        if (!failed.some((f) => f.id === m.id)) {
          next.delete(m.name.trim().toLowerCase())
        }
      }
      return next
    })
    setDeleting(false)
    if (failed.length > 0) {
      setError(`Could not remove ${failed.length} saved module(s). Try again.`)
    } else {
      setPendingDelete(false)
    }
  }

  return (
    <div className="app-shell with-mobile-nav">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[color-mix(in_oklab,var(--color-bg)_86%,transparent)] backdrop-blur-md">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link to="/" className="btn-ghost">
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Board</span>
            </Link>
            <div className="flex items-center gap-3 min-w-0 border-l border-[var(--color-line)] pl-3 sm:pl-4">
              <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-ink)] text-[var(--color-accent-fg)] shrink-0">
                <Layers size={18} />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl text-[var(--color-ink)] leading-none truncate">
                  Module Clusters
                </h1>
                <p className="text-xs text-[var(--color-mute)] mt-1 truncate">
                  Which clients share a module
                </p>
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5 anim-fade">
        {error && <ErrorBanner message={error} onRetry={load} onDismiss={() => setError(null)} />}

        {loading ? (
          <LoadingState message="Loading module clusters..." />
        ) : (
          <>
            <section className="panel rounded-2xl overflow-hidden anim-rise">
              <div className="grid grid-cols-3 divide-x divide-[var(--color-line)]">
                <div className="px-4 sm:px-5 py-4">
                  <StatChip label="Modules" value={overview.modules} />
                </div>
                <div className="px-4 sm:px-5 py-4">
                  <StatChip label="Clients" value={overview.clients} />
                </div>
                <div className="px-4 sm:px-5 py-4">
                  <StatChip label="Jobs" value={overview.assignments} />
                </div>
              </div>
            </section>

            <section className="panel rounded-2xl p-4 sm:p-5 space-y-4 anim-rise anim-rise-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--color-bg)] border border-[var(--color-line)]">
                  {SCOPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setScope(s.id)
                        setSelectedCode(null)
                        setCheckedCodes(new Set())
                      }}
                      className={`px-3.5 py-1.5 text-sm font-semibold rounded-lg border transition-colors ${
                        scope === s.id ? 'chip-active' : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--color-bg)] border border-[var(--color-line)]">
                  {KINDS.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        setKind(k.id)
                        setSelectedCode(null)
                        setCheckedCodes(new Set())
                      }}
                      className={`px-3.5 py-1.5 text-sm font-semibold rounded-lg border transition-colors ${
                        kind === k.id ? 'chip-active' : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--color-mute)] ml-auto tabular-nums">
                  {`Showing ${filtered.length}${query.trim() ? ` of ${clusters.length}` : ''} module${filtered.length !== 1 ? 's' : ''}`}
                </p>
              </div>

              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-mute)] pointer-events-none"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter modules… e.g. research001"
                  className="field !pl-10"
                />
              </div>

              {checkedCount > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2.5">
                  <span className="text-xs text-[var(--color-mute)] tabular-nums">
                    {checkedCount} selected
                    {deletableSaved.length > 0
                      ? ` · ${deletableSaved.length} in saved list`
                      : ' · none in saved list'}
                  </span>
                  <div className="flex flex-wrap gap-2 ml-auto">
                    <button
                      type="button"
                      disabled={deleting || deletableSaved.length === 0}
                      onClick={() => setPendingDelete(true)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-[var(--color-danger)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-[filter]"
                    >
                      <Trash2 size={13} />
                      Delete saved
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setCheckedCodes(new Set())}
                      className="btn-ghost !h-8 !text-xs"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </section>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-line-strong)] bg-[color-mix(in_oklab,var(--color-bg-elevated)_75%,transparent)] px-6 py-16 text-center anim-rise anim-rise-2">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-bg)] border border-[var(--color-line)] text-[var(--color-mute)]">
                  <FileText size={22} />
                </div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  {query.trim()
                    ? `No modules match “${query.trim()}”`
                    : 'No modules found in this scope'}
                </p>
                <p className="text-xs text-[var(--color-mute)] mt-1.5 max-w-sm mx-auto">
                  Assignments with a module code will show up here as shared client clusters.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 anim-rise anim-rise-2">
                <aside className="lg:col-span-4 xl:col-span-3 space-y-3">
                  {/* Mobile module scroller */}
                  <div className="lg:hidden scroll-x flex gap-2 pb-1">
                    {filtered.map((m) => {
                      const key = m.moduleCode.toLowerCase()
                      const active =
                        selectedCode &&
                        m.moduleCode.toLowerCase() === selectedCode.toLowerCase()
                      return (
                        <button
                          key={`chip-${key}`}
                          type="button"
                          onClick={() => setSelectedCode(m.moduleCode)}
                          className={`shrink-0 px-3.5 py-2 rounded-xl text-sm font-mono font-semibold border transition-colors ${
                            active ? 'chip-active' : 'chip-idle bg-[var(--color-bg-elevated)]'
                          }`}
                        >
                          {m.moduleCode}
                        </button>
                      )
                    })}
                  </div>

                  <div className="panel rounded-2xl overflow-hidden hidden lg:block">
                    <div className="px-4 py-3 border-b border-[var(--color-line)] flex items-center justify-between gap-2">
                      <p className="label-caps !mb-0">Modules</p>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-mute)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={allFilteredChecked}
                          ref={(el) => {
                            if (el) el.indeterminate = someFilteredChecked && !allFilteredChecked
                          }}
                          onChange={toggleAllFiltered}
                          disabled={deleting}
                          className="w-3.5 h-3.5 rounded border-[var(--color-line-strong)] text-[var(--color-ink)] focus:ring-[var(--color-ink)]/20"
                        />
                        Select
                      </label>
                    </div>
                    <ul className="max-h-[min(70vh,600px)] overflow-y-auto">
                      {filtered.map((m, index) => {
                        const key = m.moduleCode.toLowerCase()
                        const active =
                          selectedCode &&
                          m.moduleCode.toLowerCase() === selectedCode.toLowerCase()
                        const checked = checkedCodes.has(key)
                        const inSaved = savedByName.has(key)
                        return (
                          <li key={key}>
                            <div
                              className={`relative flex items-start gap-2.5 px-3 py-3 transition-colors border-b border-[var(--color-line)] last:border-0 ${
                                active
                                  ? 'bg-[color-mix(in_oklab,var(--color-ink)_6%,transparent)]'
                                  : 'hover:bg-[color-mix(in_oklab,var(--color-ink)_3.5%,transparent)]'
                              }`}
                            >
                              {active && (
                                <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[var(--color-signal)]" />
                              )}
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => toggleChecked(m.moduleCode, e)}
                                disabled={deleting}
                                aria-label={`Select ${m.moduleCode}`}
                                className="mt-1 w-3.5 h-3.5 rounded border-[var(--color-line-strong)] text-[var(--color-ink)] focus:ring-[var(--color-ink)]/20 shrink-0"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedCode(m.moduleCode)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-[10px] font-bold tabular-nums text-[var(--color-mute)] w-4 shrink-0">
                                    {String(index + 1).padStart(2, '0')}
                                  </span>
                                  <p
                                    className={`text-sm font-mono font-semibold truncate ${
                                      active
                                        ? 'text-[var(--color-ink)]'
                                        : 'text-[var(--color-ink-soft)]'
                                    }`}
                                  >
                                    {m.moduleCode}
                                  </p>
                                  {inSaved && (
                                    <span
                                      title="In saved modules list"
                                      className="inline-flex items-center justify-center h-5 w-5 rounded-md bg-[var(--color-signal)]/12 text-[var(--color-signal)] shrink-0"
                                    >
                                      <Bookmark size={11} />
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[var(--color-mute)] mt-1 pl-6">
                                  {m.clientCount} client{m.clientCount !== 1 ? 's' : ''} ·{' '}
                                  {m.assignmentCount} job
                                  {m.assignmentCount !== 1 ? 's' : ''}
                                </p>
                              </button>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </aside>

                <section className="lg:col-span-8 xl:col-span-9">
                  {selected ? (
                    <div className="panel rounded-2xl overflow-hidden">
                      <div className="relative px-5 sm:px-6 py-5 border-b border-[var(--color-line)] overflow-hidden">
                        <div
                          className="pointer-events-none absolute inset-0 opacity-70"
                          style={{
                            backgroundImage:
                              'radial-gradient(600px 180px at 0% 0%, color-mix(in oklab, var(--color-signal) 10%, transparent), transparent 60%)',
                          }}
                        />
                        <div className="relative flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="label-caps">Clients on this module</p>
                            <h2 className="font-display text-2xl sm:text-3xl font-mono text-[var(--color-ink)] tracking-tight break-all">
                              {selected.moduleCode}
                            </h2>
                            {savedByName.has(selected.moduleCode.toLowerCase()) && (
                              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-signal)]">
                                <Bookmark size={12} />
                                Saved in your modules list
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3.5 py-2.5 min-w-[5.5rem]">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Clients
                              </p>
                              <p className="text-lg font-bold tabular-nums text-[var(--color-ink)] leading-none mt-1">
                                {selected.clientCount}
                              </p>
                            </div>
                            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3.5 py-2.5 min-w-[5.5rem]">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Jobs
                              </p>
                              <p className="text-lg font-bold tabular-nums text-[var(--color-ink)] leading-none mt-1">
                                {selected.assignmentCount}
                              </p>
                            </div>
                            <label className="lg:hidden inline-flex items-center gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-mute)]">
                              <input
                                type="checkbox"
                                checked={checkedCodes.has(selected.moduleCode.toLowerCase())}
                                onChange={(e) => toggleChecked(selected.moduleCode, e)}
                                disabled={deleting}
                                className="w-3.5 h-3.5 rounded border-[var(--color-line-strong)]"
                              />
                              Select
                            </label>
                          </div>
                        </div>
                      </div>

                      {selected.clients.length === 0 ? (
                        <p className="px-5 py-12 text-sm text-center text-[var(--color-mute)]">
                          No clients for this module.
                        </p>
                      ) : (
                        <div>
                          {selected.clients.map((c) => (
                            <ClientBlock key={c.clientName.toLowerCase()} client={c} />
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--color-line-strong)] px-6 py-16 text-center">
                      <p className="text-sm text-[var(--color-mute)]">
                        Select a module to see its clients.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {pendingDelete && (
        <ConfirmDialog
          title={`Remove ${deletableSaved.length} saved module${deletableSaved.length !== 1 ? 's' : ''}?`}
          message="These codes will be removed from your saved Modules list (dropdown). Assignments that already use these codes will not be deleted or changed."
          confirmLabel="Delete"
          cancelLabel="Cancel"
          confirmVariant="danger"
          loading={deleting}
          onCancel={() => {
            if (!deleting) setPendingDelete(false)
          }}
          onConfirm={confirmDeleteSaved}
        />
      )}

      <MobileBottomNav />
    </div>
  )
}
