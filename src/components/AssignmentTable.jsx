import { Pencil, Trash2, ChevronDown, ChevronUp, AlertTriangle, Clock, CheckCircle, Loader, FileX } from 'lucide-react'
import {
  formatDate,
  formatDateTime,
  formatCurrency,
  calcProfit,
  calcClientOwes,
  isOverdue,
  isDueToday,
  isUrgentWarning,
  daysUntilDue,
  toDateInputValue,
  toTimeInputValue,
  combineLocalDateTime,
} from '../utils/helpers.js'
import { useEffect, useRef, useState } from 'react'

function StatusBadge({ status }) {
  const map = {
    Pending: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    'In Progress': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    Completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  }
  const icons = {
    Pending: Clock,
    'In Progress': Loader,
    Completed: CheckCircle,
  }
  const Icon = icons[status] || Clock
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold ${map[status] || ''}`}>
      <Icon size={11} />
      {status}
    </span>
  )
}

/**
 * Paid/Unpaid badge with confirm popover.
 * For subcontractor → Paid, also capture payment date + editable time.
 */
function PaidBadge({
  paid,
  label,
  onToggle,
  disabled = false,
  kind = 'client',
  paidAt = null,
}) {
  const [open, setOpen] = useState(false)
  const [payDate, setPayDate] = useState('')
  const [payTime, setPayTime] = useState('')
  const wrapRef = useRef(null)
  const nextPaid = !paid
  const nextLabel = nextPaid ? 'Paid' : 'Unpaid'
  const kindLabel = kind === 'sub' ? 'subcontractor' : 'client'
  const needsPaidAt = kind === 'sub' && nextPaid

  useEffect(() => {
    if (!open) return
    if (needsPaidAt) {
      const base = paidAt ? new Date(paidAt) : new Date()
      setPayDate(toDateInputValue(isNaN(base) ? new Date() : base))
      setPayTime(toTimeInputValue(isNaN(base) ? new Date() : base))
    }
    function onDoc(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, needsPaidAt, paidAt])

  const classes = `inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold transition-all ${
    paid
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
      : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
  }`

  if (!onToggle) {
    return (
      <span className={classes}>
        {paid ? '✓' : '✗'} {label}
      </span>
    )
  }

  function handleConfirm() {
    if (needsPaidAt) {
      if (!payDate) return
      const iso = combineLocalDateTime(payDate, payTime || toTimeInputValue())
      if (!iso) return
      setOpen(false)
      onToggle({ paidAt: iso })
      return
    }
    setOpen(false)
    onToggle(kind === 'sub' ? { paidAt: null } : undefined)
  }

  return (
    <div ref={wrapRef} className="relative inline-block mt-1">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (!disabled) setOpen((v) => !v)
        }}
        disabled={disabled}
        title={`Change ${kindLabel} payment status`}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`${classes} hover:ring-2 hover:ring-offset-1 hover:ring-slate-300 dark:hover:ring-slate-600 dark:hover:ring-offset-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer`}
      >
        {paid ? '✓' : '✗'} {label}
      </button>

      {open && (
        <div
          role="dialog"
          onClick={(e) => e.stopPropagation()}
          className={`absolute z-30 left-0 top-full mt-1.5 rounded-xl bg-[var(--color-bg-elevated)] border border-slate-200 dark:border-slate-700 shadow-xl p-2.5 ${
            needsPaidAt ? 'w-56' : 'w-48'
          }`}
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 mb-2 leading-snug">
            Mark this {kindLabel} as{' '}
            <span className={`font-bold ${nextPaid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
              {nextLabel}
            </span>
            ?
          </p>

          {needsPaidAt && (
            <div className="space-y-2 mb-2.5 px-0.5">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Paid on
                </label>
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => {
                    const next = e.target.value
                    setPayDate(next)
                    // Selecting a date stamps the current time (still editable).
                    if (next) setPayTime(toTimeInputValue())
                  }}
                  className="w-full h-8 px-2 text-xs rounded-lg bg-[var(--color-bg)] dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Time
                </label>
                <input
                  type="time"
                  value={payTime}
                  onChange={(e) => setPayTime(e.target.value)}
                  className="w-full h-8 px-2 text-xs rounded-lg bg-[var(--color-bg)] dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
                />
                <p className="text-[10px] text-slate-400 mt-1">Auto-filled · editable</p>
              </div>
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={needsPaidAt && !payDate}
              className={`flex-1 h-8 rounded-lg text-xs font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                nextPaid
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-500 hover:bg-amber-600'
              }`}
            >
              Confirm
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function DueDateCell({ dueDate, status, highlightUrgent }) {
  const overdue = highlightUrgent && isOverdue(dueDate, status)
  const today = highlightUrgent && isDueToday(dueDate)
  const urgent = highlightUrgent && isUrgentWarning(dueDate, status)
  const days = daysUntilDue(dueDate)

  if (!dueDate) return <span className="text-slate-400">—</span>

  return (
    <div>
      <div className="flex items-center gap-1.5">
        {urgent && (
          <AlertTriangle size={14} className="text-orange-500 dark:text-orange-400 shrink-0" />
        )}
        <span
          className={`text-sm font-medium ${
            highlightUrgent && overdue
              ? 'text-rose-600 dark:text-rose-400'
              : highlightUrgent && urgent
              ? 'text-orange-600 dark:text-orange-400'
              : highlightUrgent && today
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-700 dark:text-slate-200'
          }`}
        >
          {formatDate(dueDate)}
        </span>
      </div>
      {status !== 'Completed' && days !== null && (
        <p
          className={`text-xs mt-0.5 ${
            highlightUrgent && overdue
              ? 'text-rose-500'
              : highlightUrgent && urgent
              ? 'text-orange-500 dark:text-orange-400 font-medium'
              : highlightUrgent && today
              ? 'text-amber-500'
              : 'text-slate-400'
          }`}
        >
          {highlightUrgent && overdue
            ? `${Math.abs(days)}d overdue`
            : highlightUrgent && today
            ? 'Due today!'
            : highlightUrgent && urgent
            ? `${days}d left — urgent`
            : `${days}d left`}
        </p>
      )}
    </div>
  )
}

function RowExpandedDetails({ a }) {
  const profit = calcProfit(a.clientPrice, a.subcontractorPrice)
  return (
    <tr>
      <td colSpan={99} className="px-6 pb-4 pt-0">
        <div className="ml-0 p-4 rounded-xl bg-[var(--color-bg)] dark:bg-slate-700/30 border border-slate-200 dark:border-slate-600 text-sm grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3">
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">Date Received</p>
            <p className="text-slate-700 dark:text-slate-200">{formatDate(a.dateReceived) || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">Assignment No.</p>
            <p className="text-slate-700 dark:text-slate-200">{a.assignmentNumber?.trim() || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">Subcontractor</p>
            <p className="text-slate-700 dark:text-slate-200">
              {a.subcontractorIsSelf
                ? 'Self-assigned'
                : a.subcontractorName?.trim() || 'Unassigned'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">Client Advance</p>
            <p className="text-slate-700 dark:text-slate-200">
              {formatCurrency(a.clientAdvance, { optional: true })}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">Profit</p>
            <p className={`font-semibold ${profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {formatCurrency(profit)}
            </p>
          </div>
          {a.notes && (
            <div className="col-span-full">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">Notes</p>
              <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{a.notes}</p>
            </div>
          )}
        </div>
      </td>
    </tr>
  )
}

function TableRow({ a, onEdit, onDelete, onTogglePayment, togglingId, highlightUrgent }) {
  const [expanded, setExpanded] = useState(false)
  const overdue = highlightUrgent && isOverdue(a.dueDate, a.assignmentStatus)
  const completed = highlightUrgent && a.assignmentStatus === 'Completed'
  const urgent = highlightUrgent && isUrgentWarning(a.dueDate, a.assignmentStatus)
  const isSelfAssigned = a.subcontractorIsSelf === true
  const hasNoSubName = !(a.subcontractorName || '').trim()
  const subPrice = parseFloat(a.subcontractorPrice) || 0
  // True "no sub payout" rows: ME, or empty name with no price.
  // Priced-but-unnamed rows can still be marked paid (settlement treats them as unpaid).
  const subPaymentLocked = isSelfAssigned || (hasNoSubName && subPrice <= 0)
  const profit = calcProfit(
    a.clientPrice,
    isSelfAssigned ? 0 : a.subcontractorPrice
  )
  const isToggling = togglingId === a.id

  const rowBase = highlightUrgent
    ? completed
      ? 'bg-emerald-50/40 dark:bg-emerald-900/10'
      : overdue
      ? 'bg-rose-50/50 dark:bg-rose-900/15'
      : urgent
      ? 'bg-orange-50/60 dark:bg-orange-900/15 ring-1 ring-inset ring-orange-200/60 dark:ring-orange-800/40'
      : 'bg-[var(--color-bg-elevated)]'
    : 'bg-[var(--color-bg-elevated)]'

  return (
    <>
      <tr
        className={`border-b border-slate-100 dark:border-slate-700/50 hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] dark:hover:bg-slate-700/30 transition-colors cursor-pointer ${rowBase}`}
        onClick={() => setExpanded((v) => !v)}
      >
        <td className="w-1 p-0">
          <div
            className={`w-1 h-full min-h-[52px] rounded-l ${
              highlightUrgent && completed
                ? 'bg-emerald-400 dark:bg-emerald-500'
                : highlightUrgent && overdue
                ? 'bg-rose-400 dark:bg-rose-500'
                : highlightUrgent && urgent
                ? 'bg-orange-400 dark:bg-orange-500'
                : highlightUrgent && isDueToday(a.dueDate)
                ? 'bg-amber-400 dark:bg-amber-500'
                : 'bg-transparent'
            }`}
          />
        </td>

        <td className="px-4 py-3 min-w-[150px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{a.clientName || '—'}</p>
            {a.isGroupAssignment && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-[var(--color-signal)]/12 text-[var(--color-signal)] border border-[var(--color-signal)]/25">
                {a.groupId ? a.groupId : 'Group'}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-900 dark:text-zinc-100 dark:text-zinc-300 font-mono font-medium">{a.moduleCode || '—'}</p>
          {a.assignmentNumber?.trim() && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{a.assignmentNumber}</p>
          )}
          {a.isGroupAssignment && Array.isArray(a.groupMembers) && a.groupMembers.length > 0 && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate" title={a.groupMembers.join(', ')}>
              Members: {a.groupMembers.join(', ')}
            </p>
          )}
          {isSelfAssigned ? (
            <p className="text-xs text-teal-500/80 dark:text-zinc-300/70 mt-0.5 font-medium">Self / ME</p>
          ) : hasNoSubName ? (
            <p className="text-xs text-slate-400 mt-0.5 italic">Unassigned</p>
          ) : null}
        </td>

        <td className="px-4 py-3 min-w-[120px]">
          <DueDateCell
            dueDate={a.dueDate}
            status={a.assignmentStatus}
            highlightUrgent={highlightUrgent}
          />
        </td>

        <td className="px-4 py-3">
          <StatusBadge status={a.assignmentStatus} />
          {highlightUrgent && overdue && (
            <div className="mt-1">
              <AlertTriangle size={11} className="inline text-rose-500 mr-0.5" />
              <span className="text-xs text-rose-500 font-medium">Overdue</span>
            </div>
          )}
          {highlightUrgent && urgent && !overdue && (
            <div className="mt-1">
              <span className="text-xs text-orange-600 dark:text-orange-400 font-semibold">Due soon</span>
            </div>
          )}
        </td>

        <td className="px-4 py-3 min-w-[130px]" onClick={(e) => e.stopPropagation()}>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {formatCurrency(a.clientPrice, { optional: true })}
          </p>
          {(parseFloat(a.clientAdvance) || 0) > 0 && (
            <p className="text-xs text-slate-400 mt-0.5">
              Adv: {formatCurrency(a.clientAdvance)}
              {!a.clientPaidStatus && (
                <>
                  {' '}
                  · Due:{' '}
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    {formatCurrency(
                      calcClientOwes(a.clientPrice, a.clientAdvance, a.clientPaidStatus)
                    )}
                  </span>
                </>
              )}
            </p>
          )}
          <PaidBadge
            paid={a.clientPaidStatus}
            label={a.clientPaidStatus ? 'Paid' : 'Unpaid'}
            kind="client"
            disabled={isToggling}
            onToggle={
              onTogglePayment
                ? () => onTogglePayment(a, 'clientPaidStatus')
                : undefined
            }
          />
        </td>

        <td className="px-4 py-3 min-w-[130px]" onClick={(e) => e.stopPropagation()}>
          {isSelfAssigned ? (
            <>
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">—</p>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 dark:bg-zinc-800 dark:text-zinc-200 mt-1">
                Self · no payout
              </span>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(a.subcontractorPrice, { optional: true })}
              </p>
              <PaidBadge
                paid={a.subcontractorPaidStatus}
                label={a.subcontractorPaidStatus ? 'Paid' : 'Unpaid'}
                kind="sub"
                paidAt={a.subcontractorPaidAt}
                disabled={isToggling || subPaymentLocked}
                onToggle={
                  onTogglePayment && !subPaymentLocked
                    ? (extras) => onTogglePayment(a, 'subcontractorPaidStatus', extras)
                    : undefined
                }
              />
              {a.subcontractorPaidStatus && a.subcontractorPaidAt && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Paid {formatDateTime(a.subcontractorPaidAt)}
                </p>
              )}
            </>
          )}
        </td>

        <td className="px-4 py-3 min-w-[100px]">
          <span
            className={`text-sm font-bold ${
              profit > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : profit < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500'
            }`}
          >
            {formatCurrency(profit)}
          </span>
        </td>

        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onEdit(a)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:text-zinc-100 dark:hover:text-zinc-300 transition-colors"
              title="Edit"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={() => onDelete(a.id)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
            <button
              onClick={() => setExpanded((v) => !v)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              title={expanded ? 'Collapse' : 'Expand details'}
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </td>
      </tr>
      {expanded && <RowExpandedDetails a={a} />}
    </>
  )
}

export default function AssignmentTable({
  assignments,
  onEdit,
  onDelete,
  onTogglePayment,
  togglingId = null,
  activeTab = 'active',
}) {
  const highlightUrgent = activeTab === 'urgent'

  if (assignments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl bg-[var(--color-bg-elevated)] border border-slate-200 dark:border-slate-700">
        <FileX size={40} className="text-slate-300 dark:text-slate-600 mb-3" />
        <p className="text-slate-500 dark:text-slate-400 font-medium">No assignments found</p>
        <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
          Try adjusting your filters or add a new assignment
        </p>
      </div>
    )
  }

  return (
    <div className="panel rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-[var(--color-bg)] dark:bg-slate-700/50 border-b border-slate-200 dark:border-slate-700">
              <th className="w-1 p-0" />
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Client / Module
              </th>
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Due Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Client Price
              </th>
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Sub Price
              </th>
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Profit
              </th>
              <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <TableRow
                key={a.id}
                a={a}
                onEdit={onEdit}
                onDelete={onDelete}
                onTogglePayment={onTogglePayment}
                togglingId={togglingId}
                highlightUrgent={highlightUrgent}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-700/50 flex flex-wrap gap-4 text-xs text-slate-400">
        {highlightUrgent ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> Completed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> Overdue
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-orange-400" /> Due ≤ 2 days
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Due Today
            </span>
          </>
        ) : activeTab === 'history' ? (
          <span className="text-slate-400 dark:text-slate-500">
            History view — archived seasons · dashboard totals above are from History
          </span>
        ) : (
          <span className="text-slate-400 dark:text-slate-500">
            Tap Paid / Unpaid → Confirm to change · switch to Urgent for due-date highlights
          </span>
        )}
        <span className="flex items-center gap-1.5 ml-auto text-slate-300 dark:text-slate-600">
          Click row to expand details
        </span>
      </div>
    </div>
  )
}
