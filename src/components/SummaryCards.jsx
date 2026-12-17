import { Link } from 'react-router-dom'
import { formatCurrency } from '../utils/helpers.js'

function Cell({ label, value, hint, tone = 'ink', className = '', to = null }) {
  const tones = {
    ink: 'text-[var(--color-ink)]',
    signal: 'text-[var(--color-signal)]',
    warn: 'text-[var(--color-warn)]',
    danger: 'text-[var(--color-danger)]',
  }
  const inner = (
    <>
      <p className="label-caps !mb-2 sm:!mb-3">{label}</p>
      <p
        className={`metric-value break-words [overflow-wrap:anywhere] ${tones[tone] || tones.ink}`}
      >
        {value}
      </p>
      {hint && (
        <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-[var(--color-mute)] leading-snug break-words">
          {hint}
        </p>
      )}
    </>
  )
  const base = `px-3 py-3.5 sm:px-5 sm:py-5 min-w-0 max-w-full overflow-hidden block ${className}`
  if (to) {
    return (
      <Link
        to={to}
        className={`${base} hover:bg-[color-mix(in_oklab,var(--color-ink)_3%,transparent)] transition-colors`}
      >
        {inner}
      </Link>
    )
  }
  return <div className={base}>{inner}</div>
}

/**
 * Editorial ledger strip — numbers separated by hairlines, not icon cards.
 */
export default function SummaryCards({ summary, totalAssignments, scopeLabel = 'Current season' }) {
  const { totalExpectedProfit, totalRealizedProfit, pendingClientPayments, pendingSubPayments } =
    summary

  return (
    <section className="anim-fade space-y-3 min-w-0 w-full">
      <div className="flex items-end justify-between gap-3 px-0.5 min-w-0">
        <div className="min-w-0">
          <p className="label-caps !mb-1">Ledger</p>
          <h2 className="font-display text-xl sm:text-3xl text-[var(--color-ink)] leading-tight break-words">
            {scopeLabel}
          </h2>
        </div>
      </div>

      <div className="panel rounded-2xl overflow-hidden grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-[var(--color-line)] min-w-0 w-full">
        <Cell
          className="anim-rise"
          label="Expected"
          value={formatCurrency(totalExpectedProfit)}
          hint={`${totalAssignments} assignment${totalAssignments !== 1 ? 's' : ''}`}
        />
        <Cell
          className="anim-rise anim-rise-1"
          label="Realized"
          value={formatCurrency(totalRealizedProfit)}
          hint="Client paid"
          tone="signal"
        />
        <Cell
          className="anim-rise anim-rise-2"
          label="Clients owe"
          value={formatCurrency(pendingClientPayments)}
          hint="Balance sheet →"
          tone="warn"
          to="/clients"
        />
        <Cell
          className="anim-rise anim-rise-3"
          label="You owe subs"
          value={formatCurrency(pendingSubPayments)}
          hint="Payout queue →"
          tone="danger"
          to="/payouts"
        />
      </div>
    </section>
  )
}
