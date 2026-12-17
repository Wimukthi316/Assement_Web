import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Layers,
  Search,
  Users,
  FileText,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  Clock,
  Loader,
  Trash2,
  Loader2,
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
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { LoadingState, ErrorBanner } from '../components/StatusMessages.jsx'

const SCOPES = [
  { id: 'current', label: 'Current' },
  { id: 'history', label: 'History' },
  { id: 'all', label: 'All' },
]

function StatusDot({ status }) {
  const map = {
    Pending: 'text-amber-600 dark:text-amber-400',
    'In Progress': 'text-blue-600 dark:text-blue-400',
    Completed: 'text-emerald-600 dark:text-emerald-400',
  }
  const Icon =
    status === 'Completed' ? CheckCircle : status === 'In Progress' ? Loader : Clock
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${map[status] || 'text-slate-500'}`}>
      <Icon size={12} />
      {status || '—'}
    </span>
  )
}

function ClientBlock({ client }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-b border-slate-100 dark:border-slate-700/80 last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
      >
        <span className="text-slate-400 shrink-0">
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
            {client.clientName}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {client.assignmentCount} assignment{client.assignmentCount !== 1 ? 's' : ''}
          </p>
        </div>
        <Users size={14} className="text-slate-300 dark:text-slate-600 shrink-0" />
      </button>

      {open && (
        <div className="px-4 pb-3 pl-11 space-y-2">
          {client.assignments.map((a) => (
            <div
              key={a.id}
              className="rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/60 px-3 py-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {a.assignmentNumber || 'No assignment #'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Due {formatDate(a.dueDate)}
                    {a.subcontractorIsSelf
                      ? ' · ME'
                      : a.subcontractorName
                        ? ` · ${a.subcontractorName}`
                        : ''}
                  </p>
                </div>
                <StatusDot status={a.assignmentStatus} />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Client {formatCurrency(a.clientPrice)}</span>
                <span>
                  Due left{' '}
                  {formatCurrency(
                    calcClientOwes(a.clientPrice, a.clientAdvance, a.clientPaidStatus)
                  )}
                </span>
                <span
                  className={
                    calcProfit(a.clientPrice, a.subcontractorPrice) >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  Profit {formatCurrency(calcProfit(a.clientPrice, a.subcontractorPrice))}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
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
    () => getModuleClusters(assignments, { scope }),
    [assignments, scope]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return clusters
    return clusters.filter((m) => m.moduleCode.toLowerCase().includes(q))
  }, [clusters, query])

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 dark:bg-indigo-500 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/30">
                <Layers size={18} className="text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold text-slate-900 dark:text-white leading-none truncate">
                  Module Clusters
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-none mt-0.5 truncate">
                  See which clients share a module
                </p>
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {error && <ErrorBanner message={error} onRetry={load} onDismiss={() => setError(null)} />}

        {loading ? (
          <LoadingState message="Loading module clusters..." />
        ) : (
          <>
            <div className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {SCOPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setScope(s.id)
                      setSelectedCode(null)
                      setCheckedCodes(new Set())
                    }}
                    className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
                      scope === s.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
                <span className="text-xs text-slate-400 ml-auto">
                  {clusters.length} module{clusters.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter modules… e.g. research001"
                  className="w-full h-10 pl-9 pr-3 text-sm rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
                />
              </div>

              {checkedCount > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {checkedCount} selected
                    {deletableSaved.length > 0
                      ? ` · ${deletableSaved.length} in saved list`
                      : ' · none in saved list'}
                  </span>
                  <button
                    type="button"
                    disabled={deleting || deletableSaved.length === 0}
                    onClick={() => setPendingDelete(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
                  >
                    <Trash2 size={13} />
                    Delete from saved modules
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setCheckedCodes(new Set())}
                    className="h-8 px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/50 dark:bg-slate-800/40 px-6 py-16 text-center">
                <FileText size={28} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {query.trim()
                    ? `No modules match “${query.trim()}”`
                    : 'No modules found in this scope'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Assignments with a module code will show up here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <aside className="lg:col-span-4 xl:col-span-3">
                  <div className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Modules
                      </p>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={allFilteredChecked}
                          ref={(el) => {
                            if (el) el.indeterminate = someFilteredChecked && !allFilteredChecked
                          }}
                          onChange={toggleAllFiltered}
                          disabled={deleting}
                          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-500 text-indigo-600 focus:ring-indigo-500/40"
                        />
                        Select
                      </label>
                    </div>
                    <ul className="max-h-[min(70vh,560px)] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/80">
                      {filtered.map((m) => {
                        const key = m.moduleCode.toLowerCase()
                        const active =
                          selectedCode &&
                          m.moduleCode.toLowerCase() === selectedCode.toLowerCase()
                        const checked = checkedCodes.has(key)
                        const inSaved = savedByName.has(key)
                        return (
                          <li key={key}>
                            <div
                              className={`flex items-start gap-2 px-3 py-2.5 transition-colors ${
                                active
                                  ? 'bg-indigo-50 dark:bg-indigo-900/25'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => toggleChecked(m.moduleCode, e)}
                                disabled={deleting}
                                aria-label={`Select ${m.moduleCode}`}
                                className="mt-1 w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-500 text-indigo-600 focus:ring-indigo-500/40 shrink-0"
                              />
                              <button
                                type="button"
                                onClick={() => setSelectedCode(m.moduleCode)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <p
                                  className={`text-sm font-mono font-semibold truncate ${
                                    active
                                      ? 'text-indigo-700 dark:text-indigo-300'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {m.moduleCode}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {m.clientCount} client{m.clientCount !== 1 ? 's' : ''} ·{' '}
                                  {m.assignmentCount} assignment
                                  {m.assignmentCount !== 1 ? 's' : ''}
                                  {inSaved ? ' · saved' : ''}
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
                    <div className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          Clients on this module
                        </p>
                        <h2 className="text-xl font-bold font-mono text-indigo-700 dark:text-indigo-300">
                          {selected.moduleCode}
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                          {selected.clientCount} client
                          {selected.clientCount !== 1 ? 's' : ''} · {selected.assignmentCount}{' '}
                          assignment{selected.assignmentCount !== 1 ? 's' : ''}
                        </p>
                      </div>

                      {selected.clients.length === 0 ? (
                        <p className="px-5 py-10 text-sm text-center text-slate-400">
                          No clients for this module.
                        </p>
                      ) : (
                        <div>
                          {selected.clients.map((c) => (
                            <ClientBlock
                              key={c.clientName.toLowerCase()}
                              client={c}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 px-6 py-16 text-center">
                      <p className="text-sm text-slate-500">Select a module to see its clients.</p>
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
    </div>
  )
}
