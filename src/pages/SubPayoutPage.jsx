import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Wallet,
  CheckCircle2,
  Loader2,
  User,
  ChevronDown,
} from 'lucide-react'
import { fetchAssignments, updateAssignment } from '../services/api.js'
import {
  getSubPayoutQueue,
  formatCurrency,
  formatDate,
} from '../utils/helpers.js'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import MobileBottomNav from '../components/MobileBottomNav.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { LoadingState, ErrorBanner } from '../components/StatusMessages.jsx'

export default function SubPayoutPage() {
  const { user } = useAuth()
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [togglingId, setTogglingId] = useState(null)
  const [payTarget, setPayTarget] = useState(null)
  const [openSubs, setOpenSubs] = useState(() => new Set())

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAssignments()
      setAssignments(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load payouts')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const queue = useMemo(() => getSubPayoutQueue(assignments), [assignments])
  const totalOwed = useMemo(
    () => queue.reduce((n, s) => n + s.totalOwed, 0),
    [queue]
  )
  const jobCount = useMemo(
    () => queue.reduce((n, s) => n + s.jobs.length, 0),
    [queue]
  )

  useEffect(() => {
    if (queue.length === 0) return
    setOpenSubs((prev) => {
      if (prev.size > 0) return prev
      return new Set([queue[0].name.toLowerCase()])
    })
  }, [queue])

  function toggleSub(name) {
    const key = name.toLowerCase()
    setOpenSubs((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function markPaid(assignment) {
    if (!assignment?.id || togglingId) return
    setTogglingId(assignment.id)
    setError(null)
    try {
      const saved = await updateAssignment({
        id: assignment.id,
        subcontractorPaidStatus: true,
        subcontractorPaidAt: new Date().toISOString(),
      })
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === saved.id
            ? {
                ...a,
                ...saved,
                isArchived: saved.isArchived ?? a.isArchived,
                archivedAt:
                  saved.archivedAt !== undefined ? saved.archivedAt : a.archivedAt,
                seasonId: saved.seasonId !== undefined ? saved.seasonId : a.seasonId,
              }
            : a
        )
      )
      setPayTarget(null)
    } catch (err) {
      setError(err.message || 'Failed to mark paid')
    } finally {
      setTogglingId(null)
    }
  }

  async function markAllPaidForSub(sub) {
    if (!sub?.jobs?.length || togglingId) return
    setTogglingId(`bulk-${sub.name}`)
    setError(null)
    try {
      const paidAt = new Date().toISOString()
      const results = await Promise.all(
        sub.jobs.map((job) =>
          updateAssignment({
            id: job.id,
            subcontractorPaidStatus: true,
            subcontractorPaidAt: paidAt,
          })
        )
      )
      const byId = new Map(results.map((r) => [r.id, r]))
      setAssignments((prev) =>
        prev.map((a) => {
          const saved = byId.get(a.id)
          if (!saved) return a
          return {
            ...a,
            ...saved,
            isArchived: saved.isArchived ?? a.isArchived,
            archivedAt:
              saved.archivedAt !== undefined ? saved.archivedAt : a.archivedAt,
            seasonId: saved.seasonId !== undefined ? saved.seasonId : a.seasonId,
          }
        })
      )
      setPayTarget(null)
    } catch (err) {
      setError(err.message || 'Failed to mark payouts')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <div className="app-shell with-mobile-nav">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[color-mix(in_oklab,var(--color-bg)_86%,transparent)] backdrop-blur-md">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link to="/" className="btn-ghost">
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Board</span>
            </Link>
            <div className="flex items-center gap-3 min-w-0 border-l border-[var(--color-line)] pl-3 sm:pl-4">
              <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-ink)] text-[var(--color-accent-fg)] shrink-0">
                <Wallet size={18} />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl text-[var(--color-ink)] leading-none truncate">
                  Sub payouts
                </h1>
                <p className="text-xs text-[var(--color-mute)] mt-1 truncate">
                  Who you still owe this season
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
          <LoadingState message="Loading payout queue..." />
        ) : (
          <>
            <section className="panel rounded-2xl overflow-hidden anim-rise">
              <div className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-[var(--color-line)]">
                <div className="px-4 sm:px-5 py-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-mute)]">
                    Still owed
                  </p>
                  <p className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[var(--color-danger)] leading-none break-words">
                    {formatCurrency(totalOwed)}
                  </p>
                </div>
                <div className="px-4 sm:px-5 py-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-mute)]">
                    Unpaid jobs
                  </p>
                  <p className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[var(--color-ink)] leading-none">
                    {jobCount}
                  </p>
                </div>
                <div className="px-4 sm:px-5 py-4 col-span-2 sm:col-span-1 border-t sm:border-t-0 border-[var(--color-line)]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-mute)]">
                    Subcontractors
                  </p>
                  <p className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[var(--color-ink)] leading-none">
                    {queue.length}
                  </p>
                </div>
              </div>
            </section>

            {queue.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-line-strong)] px-6 py-16 text-center">
                <CheckCircle2
                  size={28}
                  className="mx-auto text-[var(--color-signal)] mb-3 opacity-80"
                />
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  All caught up
                </p>
                <p className="text-xs text-[var(--color-mute)] mt-1.5 max-w-sm mx-auto">
                  No open-season subcontractor payouts waiting. ME / self jobs are skipped.
                </p>
              </div>
            ) : (
              <section className="space-y-3 anim-rise anim-rise-1">
                {queue.map((sub) => {
                  const key = sub.name.toLowerCase()
                  const open = openSubs.has(key)
                  const busy = togglingId === `bulk-${sub.name}`
                  return (
                    <div key={key} className="panel rounded-2xl overflow-hidden">
                      <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3.5 border-b border-[var(--color-line)]">
                        <button
                          type="button"
                          onClick={() => toggleSub(sub.name)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-bg)] border border-[var(--color-line)] text-[var(--color-mute)] shrink-0">
                            <User size={15} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-[var(--color-ink)] truncate">
                              {sub.name}
                            </span>
                            <span className="block text-[11px] text-[var(--color-mute)] tabular-nums">
                              {sub.jobs.length} job{sub.jobs.length !== 1 ? 's' : ''} ·{' '}
                              {formatCurrency(sub.totalOwed)}
                            </span>
                          </span>
                          <ChevronDown
                            size={15}
                            className={`text-[var(--color-mute)] shrink-0 transition-transform ${
                              open ? 'rotate-0' : '-rotate-90'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          className="btn-primary !h-9 text-xs"
                          disabled={Boolean(togglingId)}
                          onClick={() => setPayTarget({ type: 'bulk', sub })}
                        >
                          {busy ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={14} />
                          )}
                          Pay all
                        </button>
                      </div>

                      {open && (
                        <ul className="divide-y divide-[var(--color-line)]">
                          {sub.jobs.map((job) => {
                            const rowBusy = togglingId === job.id
                            return (
                              <li
                                key={job.id}
                                className="px-4 sm:px-5 py-3.5 flex flex-wrap items-start gap-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-[var(--color-ink)] break-words">
                                    {job.clientName || '—'}
                                  </p>
                                  <p className="text-xs text-[var(--color-mute)] mt-0.5 font-mono break-all">
                                    {job.moduleCode || '—'}
                                    {job.assignmentNumber
                                      ? ` · ${job.assignmentNumber}`
                                      : ''}
                                  </p>
                                  <p className="text-[11px] text-[var(--color-mute)] mt-1">
                                    Due {formatDate(job.dueDate)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 ml-auto">
                                  <p className="text-sm font-bold tabular-nums text-[var(--color-ink)]">
                                    {formatCurrency(job.subcontractorPrice)}
                                  </p>
                                  <button
                                    type="button"
                                    className="btn-ghost !h-9"
                                    disabled={Boolean(togglingId)}
                                    onClick={() => setPayTarget({ type: 'one', job })}
                                  >
                                    {rowBusy ? (
                                      <Loader2 size={14} className="animate-spin" />
                                    ) : (
                                      'Mark paid'
                                    )}
                                  </button>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  )
                })}
              </section>
            )}
          </>
        )}
      </main>

      <MobileBottomNav />

      {payTarget && (
        <ConfirmDialog
          title={
            payTarget.type === 'bulk'
              ? `Pay all to ${payTarget.sub.name}?`
              : 'Mark this payout paid?'
          }
          message={
            payTarget.type === 'bulk'
              ? `Marks ${payTarget.sub.jobs.length} job(s) paid · ${formatCurrency(payTarget.sub.totalOwed)}. Date set to now.`
              : `${payTarget.job.clientName || 'Job'} · ${formatCurrency(payTarget.job.subcontractorPrice)}. Paid date set to now.`
          }
          confirmLabel="Mark paid"
          confirmVariant="primary"
          loading={Boolean(togglingId)}
          onCancel={() => !togglingId && setPayTarget(null)}
          onConfirm={() => {
            if (payTarget.type === 'bulk') markAllPaidForSub(payTarget.sub)
            else markPaid(payTarget.job)
          }}
        />
      )}
    </div>
  )
}
