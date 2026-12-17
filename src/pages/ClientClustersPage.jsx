import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Users,
  Search,
  FileText,
  ChevronDown,
  CheckCircle,
  Clock,
  Loader,
  BookOpen,
} from 'lucide-react'
import { fetchAssignments } from '../services/api.js'
import {
  getClientClusters,
  getClientBalanceSheet,
  formatDate,
  formatCurrency,
  calcProfit,
  calcClientOwes,
} from '../utils/helpers.js'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import MobileBottomNav from '../components/MobileBottomNav.jsx'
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

function ModuleBlock({ module }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-b border-[var(--color-line)] last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-[color-mix(in_oklab,var(--color-ink)_3.5%,transparent)] transition-colors"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-line)] bg-[var(--color-bg)] text-[var(--color-mute)]">
          <ChevronDown
            size={15}
            className={`transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-mono font-semibold text-[var(--color-ink)] truncate">
            {module.moduleCode}
          </p>
          <p className="text-xs text-[var(--color-mute)] mt-0.5">
            {module.assignmentCount} assignment{module.assignmentCount !== 1 ? 's' : ''}
            {module.groupIds?.length
              ? ` · Group ${module.groupIds.join(', ')}`
              : ''}
          </p>
        </div>
        <BookOpen size={14} className="text-[var(--color-mute)] shrink-0 opacity-60" />
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-4 pl-[3.25rem] sm:pl-[3.75rem] space-y-2 anim-fade">
          {module.assignments.map((a) => {
            const profit = calcProfit(a.clientPrice, a.subcontractorPrice)
            const dueLeft = calcClientOwes(
              a.clientPrice,
              a.clientAdvance,
              a.clientPaidStatus
            )
            const unpaid = dueLeft > 0
            return (
              <div
                key={`${a.id}-${module.moduleCode}`}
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
                      {a.groupId ? ` · Group ${a.groupId}` : ''}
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

export default function ClientClustersPage() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [scope, setScope] = useState('current')
  const [kind, setKind] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedName, setSelectedName] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAssignments()
      setAssignments(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load clients')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const scopePool = useMemo(() => {
    if (scope === 'current') return assignments.filter((a) => a.isArchived !== true)
    if (scope === 'history') return assignments.filter((a) => a.isArchived === true)
    return assignments
  }, [assignments, scope])

  const clusters = useMemo(() => {
    return getClientClusters(assignments, { scope, kind }).map((c) => ({
      ...c,
      balance: getClientBalanceSheet(scopePool, c.clientName),
    }))
  }, [assignments, scope, kind, scopePool])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return clusters
    return clusters.filter((c) => c.clientName.toLowerCase().includes(q))
  }, [clusters, query])

  const overview = useMemo(() => {
    const modules = new Set()
    let assignmentCount = 0
    for (const c of clusters) {
      assignmentCount += c.assignmentCount
      for (const m of c.modules) modules.add(m.moduleCode.toLowerCase())
    }
    return {
      clients: clusters.length,
      modules: modules.size,
      assignments: assignmentCount,
    }
  }, [clusters])

  useEffect(() => {
    if (!selectedName) return
    const stillThere = filtered.some(
      (c) => c.clientName.toLowerCase() === selectedName.toLowerCase()
    )
    if (!stillThere) setSelectedName(filtered[0]?.clientName || null)
  }, [filtered, selectedName])

  useEffect(() => {
    if (selectedName) return
    if (filtered.length > 0) setSelectedName(filtered[0].clientName)
  }, [filtered, selectedName])

  const selected = useMemo(() => {
    if (!selectedName) return null
    return (
      filtered.find((c) => c.clientName.toLowerCase() === selectedName.toLowerCase()) ||
      null
    )
  }, [filtered, selectedName])

  const balance = selected?.balance || null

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
                <Users size={18} />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl text-[var(--color-ink)] leading-none truncate">
                  Client Clusters
                </h1>
                <p className="text-xs text-[var(--color-mute)] mt-1 truncate">
                  Modules + balance sheet per client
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
          <LoadingState message="Loading client clusters..." />
        ) : (
          <>
            <section className="panel rounded-2xl overflow-hidden anim-rise">
              <div className="grid grid-cols-3 divide-x divide-[var(--color-line)]">
                <div className="px-4 sm:px-5 py-4">
                  <StatChip label="Clients" value={overview.clients} />
                </div>
                <div className="px-4 sm:px-5 py-4">
                  <StatChip label="Modules" value={overview.modules} />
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
                        setSelectedName(null)
                      }}
                      className={`px-3.5 py-1.5 text-sm font-semibold rounded-lg border transition-colors ${
                        scope === s.id
                          ? 'chip-active'
                          : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink)]'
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
                        setSelectedName(null)
                      }}
                      className={`px-3.5 py-1.5 text-sm font-semibold rounded-lg border transition-colors ${
                        kind === k.id
                          ? 'chip-active'
                          : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--color-mute)] ml-auto tabular-nums">
                  {`Showing ${filtered.length}${query.trim() ? ` of ${clusters.length}` : ''} client${filtered.length !== 1 ? 's' : ''}`}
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
                  placeholder="Filter clients… e.g. A"
                  className="field !pl-10"
                />
              </div>
            </section>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-line-strong)] bg-[color-mix(in_oklab,var(--color-bg-elevated)_75%,transparent)] px-6 py-16 text-center anim-rise anim-rise-2">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-bg)] border border-[var(--color-line)] text-[var(--color-mute)]">
                  <FileText size={22} />
                </div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  {query.trim()
                    ? `No clients match “${query.trim()}”`
                    : 'No clients found in this scope'}
                </p>
                <p className="text-xs text-[var(--color-mute)] mt-1.5 max-w-sm mx-auto">
                  Assignments (and group members) will show which modules each client shares.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 anim-rise anim-rise-2">
                <aside className="lg:col-span-4 xl:col-span-3 space-y-3">
                  <div className="lg:hidden scroll-x flex gap-2 pb-1">
                    {filtered.map((c) => {
                      const key = c.clientName.toLowerCase()
                      const active =
                        selectedName &&
                        c.clientName.toLowerCase() === selectedName.toLowerCase()
                      const owes = c.balance?.remaining > 0
                      return (
                        <button
                          key={`chip-${key}`}
                          type="button"
                          onClick={() => setSelectedName(c.clientName)}
                          className={`shrink-0 px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                            active
                              ? 'chip-active'
                              : owes
                                ? 'bg-[var(--color-bg-elevated)] border-rose-500/40 text-[var(--color-ink)]'
                                : 'chip-idle bg-[var(--color-bg-elevated)]'
                          }`}
                        >
                          {c.clientName}
                          {owes ? ' · unpaid' : ''}
                        </button>
                      )
                    })}
                  </div>

                  <div className="panel rounded-2xl overflow-hidden hidden lg:block">
                    <div className="px-4 py-3 border-b border-[var(--color-line)]">
                      <p className="label-caps !mb-0">Clients</p>
                    </div>
                    <ul className="max-h-[min(70vh,600px)] overflow-y-auto">
                      {filtered.map((c, index) => {
                        const key = c.clientName.toLowerCase()
                        const active =
                          selectedName &&
                          c.clientName.toLowerCase() === selectedName.toLowerCase()
                        return (
                          <li key={key}>
                            <button
                              type="button"
                              onClick={() => setSelectedName(c.clientName)}
                              className={`relative w-full text-left px-3 py-3 border-b border-[var(--color-line)] last:border-0 transition-colors ${
                                active
                                  ? 'bg-[color-mix(in_oklab,var(--color-ink)_6%,transparent)]'
                                  : 'hover:bg-[color-mix(in_oklab,var(--color-ink)_3.5%,transparent)]'
                              }`}
                            >
                              {active && (
                                <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[var(--color-signal)]" />
                              )}
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[10px] font-bold tabular-nums text-[var(--color-mute)] w-4 shrink-0">
                                  {String(index + 1).padStart(2, '0')}
                                </span>
                                <p className="text-sm font-semibold truncate text-[var(--color-ink)]">
                                  {c.clientName}
                                </p>
                              </div>
                              <p className="text-[11px] mt-1 pl-6 text-[var(--color-mute)]">
                                {c.moduleCount} module{c.moduleCount !== 1 ? 's' : ''} ·{' '}
                                {c.assignmentCount} job{c.assignmentCount !== 1 ? 's' : ''}
                                {c.balance?.remaining > 0 ? (
                                  <span className="text-[var(--color-danger)] font-bold">
                                    {' · '}owes {formatCurrency(c.balance.remaining)}
                                  </span>
                                ) : null}
                              </p>
                            </button>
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
                            <p className="label-caps">Modules for this client</p>
                            <h2 className="font-display text-2xl sm:text-3xl text-[var(--color-ink)] tracking-tight break-words">
                              {selected.clientName}
                            </h2>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3.5 py-2.5 min-w-[5.5rem]">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Modules
                              </p>
                              <p className="text-lg font-bold tabular-nums text-[var(--color-ink)] leading-none mt-1">
                                {selected.moduleCount}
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
                          </div>
                        </div>

                        {balance && balance.jobs > 0 && (
                          <div className="relative mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2.5 min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Billed
                              </p>
                              <p className="text-sm font-bold tabular-nums text-[var(--color-ink)] mt-1 break-words">
                                {formatCurrency(balance.billed)}
                              </p>
                            </div>
                            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2.5 min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Collected
                              </p>
                              <p className="text-sm font-bold tabular-nums text-[var(--color-signal)] mt-1 break-words">
                                {formatCurrency(balance.collected)}
                              </p>
                            </div>
                            <div
                              className={`rounded-xl border bg-[var(--color-bg)] px-3 py-2.5 min-w-0 ${
                                balance.remaining > 0
                                  ? 'border-rose-500/40'
                                  : 'border-[var(--color-line)]'
                              }`}
                            >
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Still owes
                              </p>
                              <p
                                className={`text-sm font-bold tabular-nums mt-1 break-words ${
                                  balance.remaining > 0
                                    ? 'text-[var(--color-danger)]'
                                    : 'text-[var(--color-ink)]'
                                }`}
                              >
                                {formatCurrency(balance.remaining)}
                              </p>
                            </div>
                            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] px-3 py-2.5 min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)]">
                                Exp. profit
                              </p>
                              <p className="text-sm font-bold tabular-nums text-[var(--color-ink)] mt-1 break-words">
                                {formatCurrency(balance.expectedProfit)}
                              </p>
                            </div>
                            {balance.unpaidJobs > 0 && (
                              <p className="col-span-2 sm:col-span-4 text-[11px] text-[var(--color-mute)]">
                                Balance for billing client only · {balance.unpaidJobs} unpaid job
                                {balance.unpaidJobs !== 1 ? 's' : ''} · advances{' '}
                                {formatCurrency(balance.advances)}
                              </p>
                            )}
                          </div>
                        )}

                        {selected.modules.length > 0 && (
                          <div className="relative mt-4 flex flex-wrap gap-1.5">
                            {selected.modules.map((m) => (
                              <span
                                key={m.moduleCode}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-[var(--color-bg)] border border-[var(--color-line)] text-[var(--color-ink)]"
                              >
                                {m.moduleCode}
                                <span className="text-[10px] font-sans font-bold text-[var(--color-mute)] tabular-nums">
                                  ×{m.assignmentCount}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {selected.modules.length === 0 ? (
                        <p className="px-5 py-12 text-sm text-center text-[var(--color-mute)]">
                          No modules for this client.
                        </p>
                      ) : (
                        <div>
                          {selected.modules.map((m) => (
                            <ModuleBlock key={m.moduleCode.toLowerCase()} module={m} />
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--color-line-strong)] px-6 py-16 text-center">
                      <p className="text-sm text-[var(--color-mute)]">
                        Select a client to see their modules.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>

      <MobileBottomNav />
    </div>
  )
}
