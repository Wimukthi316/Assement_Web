import { Link } from 'react-router-dom'
import { CalendarRange, Layers, Trash2, Undo2, Printer } from 'lucide-react'
import { formatCurrency, formatSeasonClosedDate } from '../utils/helpers.js'

export default function SeasonPicker({
  seasons,
  selectedSeasonId,
  onSelect,
  onRestoreSeason,
  onDeleteSeason,
  deleting = false,
}) {
  if (!seasons.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[var(--color-bg-elevated)] px-4 py-8 text-center">
        <Layers size={28} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No closed seasons yet</p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
          Use “Close Season / Reset” to archive a season into History
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          Select a season
        </p>
        <div className="flex items-center gap-2">
          <Link
            to={`/print?seasonId=${encodeURIComponent(selectedSeasonId || 'all')}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--color-line-strong)] text-[var(--color-ink-soft)] hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)] transition-colors"
            title="Print or save PDF for the selected season"
          >
            <Printer size={12} />
            Print sheet
          </Link>
          <button
            type="button"
            onClick={() => onSelect('all')}
            className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors ${
              selectedSeasonId === 'all'
                ? 'bg-slate-800 dark:bg-slate-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            All seasons
          </button>
        </div>
      </div>

      <div className="scroll-x flex gap-3 pb-1 -mx-0.5 px-0.5">
        {seasons.map((season) => {
          const isSelected = selectedSeasonId === season.seasonId
          return (
            <div
              key={season.seasonId}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(season.seasonId)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(season.seasonId)
                }
              }}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer shrink-0 w-[min(100%,280px)] sm:w-[280px] ${
                isSelected
                  ? 'border-teal-500 bg-zinc-100 dark:bg-zinc-800 dark:bg-zinc-800 dark:border-teal-400 shadow-sm ring-1 ring-teal-500/30'
                  : 'border-slate-200 dark:border-slate-700 bg-[var(--color-bg-elevated)] hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className={`text-sm font-bold ${isSelected ? 'text-zinc-900 dark:text-zinc-100 dark:text-zinc-200' : 'text-slate-800 dark:text-slate-100'}`}>
                    {season.label}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-1">
                    <CalendarRange size={11} />
                    Closed {formatSeasonClosedDate(season.archivedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      isSelected
                        ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    {season.count}
                  </span>
                  <button
                    type="button"
                    title={`Restore ${season.label} to the current season`}
                    disabled={deleting}
                    onClick={(e) => {
                      e.stopPropagation()
                      onRestoreSeason?.(season)
                    }}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 disabled:opacity-50 transition-colors"
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    title={`Delete ${season.label} permanently`}
                    disabled={deleting}
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteSeason?.(season)
                    }}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-400 disabled:opacity-50 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/80">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Profit</p>
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(season.summary.totalRealizedProfit)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Expected</p>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {formatCurrency(season.summary.totalExpectedProfit)}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={(e) => {
                    e.stopPropagation()
                    onRestoreSeason?.(season)
                  }}
                  className="h-9 flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:brightness-95 disabled:opacity-50 transition-colors"
                >
                  <Undo2 size={13} />
                  Restore
                </button>
                <Link
                  to={`/print?seasonId=${encodeURIComponent(season.seasonId)}`}
                  onClick={(e) => e.stopPropagation()}
                  className="h-9 flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold border border-[var(--color-line-strong)] text-[var(--color-ink)] hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] transition-colors"
                >
                  <Printer size={13} />
                  Print
                </Link>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
