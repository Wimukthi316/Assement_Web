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
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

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

const STATUS_OPTIONS = ['Pending', 'In Progress', 'Completed']

/** Inline status change — no need to open the full edit form. */
function StatusQuickSelect({ status, onChange, disabled = false }) {
  const map = {
    Pending: 'border-amber-300/80 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    'In Progress': 'border-blue-300/80 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
    Completed: 'border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  }
  return (
    <select
      value={status || 'Pending'}
      disabled={disabled}
      aria-label="Change status"
      title="Change status"
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onChange?.(e.target.value)}
      className={`h-8 max-w-[9.5rem] pl-2 pr-7 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-ink)_14%,transparent)] disabled:opacity-50 disabled:cursor-not-allowed ${
        map[status] || 'border-[var(--color-line)] bg-[var(--color-bg)] text-[var(--color-ink)]'
      }`}
    >
      {STATUS_OPTIONS.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  )
}

/**
 * Paid/Unpaid badge with confirm popover.
 * Popover portals to document.body so table overflow:hidden cannot clip it.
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
  const [coords, setCoords] = useState({ top: 0, left: 0, placeAbove: false })
  const btnRef = useRef(null)
  const popRef = useRef(null)
  const nextPaid = !paid
  const nextLabel = nextPaid ? 'Paid' : 'Unpaid'
  const kindLabel = kind === 'sub' ? 'subcontractor' : 'client'
  const needsPaidAt = kind === 'sub' && nextPaid
  const popWidth = needsPaidAt ? 224 : 192

  function updatePosition() {
    const btn = btnRef.current
    if (!btn) return
    const rect = btn.getBoundingClientRect()
    const gap = 8
    const estimatedH = needsPaidAt ? 220 : 110
    const spaceBelow = window.innerHeight - rect.bottom
    const placeAbove = spaceBelow < estimatedH + gap && rect.top > spaceBelow
    let left = rect.left
    left = Math.min(left, window.innerWidth - popWidth - 12)
    left = Math.max(12, left)
    const top = placeAbove ? rect.top - gap : rect.bottom + gap
    setCoords({ top, left, placeAbove })
  }

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
  }, [open, needsPaidAt])

  useEffect(() => {
    if (!open) return
    if (needsPaidAt) {
      const base = paidAt ? new Date(paidAt) : new Date()
      setPayDate(toDateInputValue(isNaN(base) ? new Date() : base))
      setPayTime(toTimeInputValue(isNaN(base) ? new Date() : base))
    }
    function onDoc(e) {
      const t = e.target
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return
      setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    function onReposition() {
      updatePosition()
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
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

  const popover = open
    ? createPortal(
        <div
          ref={popRef}
          role="dialog"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            width: popWidth,
            transform: coords.placeAbove ? 'translateY(-100%)' : undefined,
            zIndex: 80,
          }}
          className="rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-line-strong)] shadow-2xl shadow-black/30 ring-1 ring-black/5 dark:ring-white/10 p-2.5"
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 mb-2 leading-snug">
            Mark this {kindLabel} as{' '}
            <span
              className={`font-bold ${
                nextPaid
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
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
                    if (next) setPayTime(toTimeInputValue())
                  }}
                  className="w-full h-8 px-2 text-xs rounded-lg bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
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
                  className="w-full h-8 px-2 text-xs rounded-lg bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
                />
                <p className="text-[10px] text-slate-400 mt-1">Auto-filled · editable</p>
              </div>
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 h-8 rounded-lg text-xs font-medium bg-[var(--color-bg)] border border-[var(--color-line)] text-[var(--color-ink-soft)] hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)] transition-colors"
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
        </div>,
        document.body
      )
    : null

  return (
    <div className="inline-block mt-1">
      <button
        ref={btnRef}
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
      {popover}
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
          {a.isGroupAssignment && Array.isArray(a.groupMembers) && a.groupMembers.length > 0 && (
            <div className="col-span-full">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-1.5">
                Group members · {a.groupMembers.length}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {a.groupMembers.map((m) => (
                  <span
                    key={m}
                    title={m}
                    className="inline-flex max-w-full px-2 py-1 rounded-lg text-[11px] leading-snug font-medium bg-slate-100 text-slate-600 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600/80 break-words"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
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

function TableRow({ a, onEdit, onDelete, onTogglePayment, onStatusChange, togglingId, highlightUrgent }) {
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

        <td className="px-4 py-3 max-w-[16rem] sm:max-w-[18rem] overflow-hidden">
          <div className="min-w-0 max-w-full overflow-hidden">
            <div className="flex items-center gap-1.5 min-w-0">
              <p
                className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate min-w-0"
                title={a.clientName || undefined}
              >
                {a.clientName || '—'}
              </p>
              {a.isGroupAssignment && (
                <span
                  className="inline-flex items-center max-w-[6.5rem] shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-[var(--color-signal)]/12 text-[var(--color-signal)] border border-[var(--color-signal)]/25 truncate"
                  title={a.groupId || 'Group'}
                >
                  {a.groupId ? a.groupId : 'Group'}
                </span>
              )}
            </div>
            <p
              className="text-xs text-zinc-900 dark:text-zinc-100 dark:text-zinc-300 font-mono font-medium truncate"
              title={a.moduleCode || undefined}
            >
              {a.moduleCode || '—'}
            </p>
            {a.assignmentNumber?.trim() && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate" title={a.assignmentNumber}>
                {a.assignmentNumber}
              </p>
            )}
            {a.isGroupAssignment && Array.isArray(a.groupMembers) && a.groupMembers.length > 0 && (
              <p
                className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate"
                title={a.groupMembers.join(', ')}
              >
                {a.groupMembers.length} members
              </p>
            )}
            {isSelfAssigned ? (
              <p className="text-xs text-teal-500/80 dark:text-zinc-300/70 mt-0.5 font-medium">Self / ME</p>
            ) : hasNoSubName ? (
              <p className="text-xs text-slate-400 mt-0.5 italic">Unassigned</p>
            ) : null}
          </div>
        </td>

        <td className="px-4 py-3 min-w-[120px]">
          <DueDateCell
            dueDate={a.dueDate}
            status={a.assignmentStatus}
            highlightUrgent={highlightUrgent}
          />
        </td>

        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
          {onStatusChange ? (
            <StatusQuickSelect
              status={a.assignmentStatus}
              disabled={isToggling}
              onChange={(next) => {
                if (next !== a.assignmentStatus) onStatusChange(a, next)
              }}
            />
          ) : (
            <StatusBadge status={a.assignmentStatus} />
          )}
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
  onStatusChange,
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
                onStatusChange={onStatusChange}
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
