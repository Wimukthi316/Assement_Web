import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { fetchAssignments } from '../services/api.js'
import {
  getHistoryAssignments,
  getSeasonGroups,
  formatCurrency,
  formatDate,
  formatSeasonClosedDate,
  calcProfit,
  calcClientOwes,
} from '../utils/helpers.js'
import { useAuth } from '../context/AuthContext.jsx'
import { LoadingState, ErrorBanner } from '../components/StatusMessages.jsx'

export default function PrintSeasonPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const seasonId = searchParams.get('seasonId') || 'all'

  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchAssignments()
      setAssignments(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load season')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const history = useMemo(() => getHistoryAssignments(assignments), [assignments])
  const seasons = useMemo(() => getSeasonGroups(history), [history])

  const selectedSeason = useMemo(() => {
    if (seasonId === 'all') return null
    if (seasonId === 'legacy') {
      return {
        seasonId: 'legacy',
        label: 'Legacy archive',
        archivedAt: null,
        count: history.filter((a) => !a.seasonId).length,
      }
    }
    return seasons.find((s) => s.seasonId === seasonId) || null
  }, [seasonId, seasons, history])

  const rows = useMemo(() => {
    if (seasonId === 'all') return history
    if (seasonId === 'legacy') return history.filter((a) => !a.seasonId)
    return history.filter((a) => a.seasonId === seasonId)
  }, [history, seasonId])

  const totals = useMemo(() => {
    let revenue = 0
    let profit = 0
    let clientOwes = 0
    for (const a of rows) {
      revenue += parseFloat(a.clientPrice) || 0
      profit += calcProfit(a.clientPrice, a.subcontractorIsSelf ? 0 : a.subcontractorPrice)
      clientOwes += calcClientOwes(a.clientPrice, a.clientAdvance, a.clientPaidStatus)
    }
    return { revenue, profit, clientOwes, count: rows.length }
  }, [rows])

  const title =
    seasonId === 'all'
      ? 'All History'
      : selectedSeason?.label || 'Season settle sheet'

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          table { break-inside: auto; }
          tr { break-inside: avoid; break-after: auto; }
        }
      `}</style>

      <div className="no-print sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50/95 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950">
          <ArrowLeft size={15} />
          Back to Board
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800"
        >
          <Printer size={15} />
          Print / Save PDF
        </button>
      </div>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {error && <ErrorBanner message={error} onRetry={load} onDismiss={() => setError(null)} />}
        {loading ? (
          <LoadingState message="Loading season…" />
        ) : (
          <>
            <header className="mb-6 border-b border-zinc-200 pb-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-500">
                AssignTrack · Settle sheet
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-zinc-500">
                {selectedSeason?.archivedAt
                  ? `Closed ${formatSeasonClosedDate(selectedSeason.archivedAt)} · `
                  : ''}
                {totals.count} assignment{totals.count !== 1 ? 's' : ''} · Printed{' '}
                {new Date().toLocaleString()}
              </p>
            </header>

            <div className="grid grid-cols-3 gap-3 mb-6 text-sm">
              <div className="rounded-lg border border-zinc-200 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Revenue</p>
                <p className="font-bold tabular-nums">{formatCurrency(totals.revenue)}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Profit</p>
                <p className="font-bold tabular-nums">{formatCurrency(totals.profit)}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Client still owes</p>
                <p className="font-bold tabular-nums">{formatCurrency(totals.clientOwes)}</p>
              </div>
            </div>

            {rows.length === 0 ? (
              <p className="text-sm text-zinc-500 py-10 text-center">No assignments in this season.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-zinc-900">
                      <th className="py-2 pr-3 font-bold">Client</th>
                      <th className="py-2 pr-3 font-bold">Module</th>
                      <th className="py-2 pr-3 font-bold">#</th>
                      <th className="py-2 pr-3 font-bold">Due</th>
                      <th className="py-2 pr-3 font-bold">Status</th>
                      <th className="py-2 pr-3 font-bold text-right">Price</th>
                      <th className="py-2 pr-3 font-bold text-right">Due left</th>
                      <th className="py-2 pr-3 font-bold">Client</th>
                      <th className="py-2 pr-3 font-bold">Sub</th>
                      <th className="py-2 font-bold text-right">Profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((a) => {
                      const profit = calcProfit(
                        a.clientPrice,
                        a.subcontractorIsSelf ? 0 : a.subcontractorPrice
                      )
                      return (
                        <tr key={a.id} className="border-b border-zinc-200 align-top">
                          <td className="py-2 pr-3">
                            <div className="font-semibold">{a.clientName || '—'}</div>
                            {a.groupId && (
                              <div className="text-[10px] text-zinc-500">Group {a.groupId}</div>
                            )}
                          </td>
                          <td className="py-2 pr-3 font-mono">{a.moduleCode || '—'}</td>
                          <td className="py-2 pr-3">{a.assignmentNumber || '—'}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">{formatDate(a.dueDate)}</td>
                          <td className="py-2 pr-3">{a.assignmentStatus || '—'}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {formatCurrency(a.clientPrice, { optional: true })}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {formatCurrency(
                              calcClientOwes(a.clientPrice, a.clientAdvance, a.clientPaidStatus)
                            )}
                          </td>
                          <td className="py-2 pr-3">{a.clientPaidStatus ? 'Paid' : 'Unpaid'}</td>
                          <td className="py-2 pr-3">
                            {a.subcontractorIsSelf
                              ? 'ME'
                              : a.subcontractorPaidStatus
                                ? 'Paid'
                                : 'Unpaid'}
                          </td>
                          <td className="py-2 text-right tabular-nums font-semibold">
                            {formatCurrency(profit)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-8 text-[11px] text-zinc-400">
              Generated by AssignTrack. Use your browser’s Print → Save as PDF to share this sheet.
            </p>
          </>
        )}
      </main>
    </div>
  )
}
