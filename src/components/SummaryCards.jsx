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
      <p className="label-caps !mb-3">{label}</p>
      <p className={`metric-value ${tones[tone] || tones.ink}`}>{value}</p>
      {hint && (
        <p className="mt-2 text-xs text-[var(--color-mute)] leading-snug">{hint}</p>
      )}
    </>
  )
  const base = `px-5 py-5 sm:px-6 min-w-0 block ${className}`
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
    <section className="anim-fade space-y-3">
      <div className="flex items-end justify-between gap-3 px-0.5">
        <div>
          <p className="label-caps !mb-1">Ledger</p>
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--color-ink)] leading-none">
            {scopeLabel}
          </h2>
        </div>
      </div>

      <div className="panel rounded-2xl overflow-hidden grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-[var(--color-line)]">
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
          hint="Open balance sheet →"
          tone="warn"
          to="/clients"
        />
        <Cell
          className="anim-rise anim-rise-3"
          label="You owe subs"
          value={formatCurrency(pendingSubPayments)}
          hint="Open payout queue →"
          tone="danger"
          to="/payouts"
        />
      </div>
    </section>
  )
}
