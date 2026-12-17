import { TrendingUp, Banknote, AlertCircle, Clock } from 'lucide-react'
import { formatCurrency } from '../utils/helpers.js'

function Metric({ icon: Icon, label, value, sub, tone = 'default', className = '' }) {
  const tones = {
    default: {
      value: 'text-teal-800 dark:text-teal-300',
      icon: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/25',
    },
    good: {
      value: 'text-emerald-700 dark:text-emerald-300',
      icon: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/25',
    },
    warn: {
      value: 'text-amber-700 dark:text-amber-300',
      icon: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/25',
    },
    danger: {
      value: 'text-rose-700 dark:text-rose-300',
      icon: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/25',
    },
  }
  const t = tones[tone] || tones.default

  return (
    <div className={`surface-panel rounded-2xl p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-[0.12em] mb-2">
            {label}
          </p>
          <p className={`font-display text-2xl font-bold leading-none tabular-nums ${t.value}`}>
            {value}
          </p>
          {sub && <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${t.icon}`}>
          <Icon size={18} />
        </div>
      </div>
    </div>
  )
}

export default function SummaryCards({ summary, totalAssignments, scopeLabel = 'Current season' }) {
  const { totalExpectedProfit, totalRealizedProfit, pendingClientPayments, pendingSubPayments } =
    summary

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-[0.14em] px-0.5">
        {scopeLabel}
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Metric
          className="animate-rise"
          icon={TrendingUp}
          label="Expected Profit"
          value={formatCurrency(totalExpectedProfit)}
          sub={`Across ${totalAssignments} assignments`}
        />
        <Metric
          className="animate-rise animate-rise-delay-1"
          icon={Banknote}
          label="Realized Profit"
          value={formatCurrency(totalRealizedProfit)}
          sub="From paid assignments"
          tone="good"
        />
        <Metric
          className="animate-rise animate-rise-delay-2"
          icon={AlertCircle}
          label="Client Owes You"
          value={formatCurrency(pendingClientPayments)}
          sub="Balance due after advances"
          tone="warn"
        />
        <Metric
          className="animate-rise animate-rise-delay-3"
          icon={Clock}
          label="You Owe Subs"
          value={formatCurrency(pendingSubPayments)}
          sub="Pending sub payments"
          tone="danger"
        />
      </div>
    </div>
  )
}
