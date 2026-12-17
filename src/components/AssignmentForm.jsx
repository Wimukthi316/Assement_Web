import { useState, useEffect } from 'react'
import { X, Save, Plus, Calculator, UserCheck, UsersRound } from 'lucide-react'
import {
  generateId,
  calcProfit,
  calcClientOwes,
  formatCurrency,
  toDateInputValue,
  toTimeInputValue,
  combineLocalDateTime,
  formatDateTime,
} from '../utils/helpers.js'
import SubcontractorSelect from './SubcontractorSelect.jsx'
import ClientSelect from './ClientSelect.jsx'
import GroupSelect from './GroupSelect.jsx'

const EMPTY_FORM = {
  dateReceived: '',
  clientName: '',
  moduleCode: '',
  assignmentNumber: '',
  dueDate: '',
  clientPrice: '',
  clientAdvance: '',
  clientPaidStatus: false,
  subcontractorName: '',
  subcontractorIsSelf: false,
  subcontractorPrice: '',
  subcontractorPaidStatus: false,
  subcontractorPaidAt: null,
  assignmentStatus: 'Pending',
  notes: '',
  isGroupAssignment: false,
  groupId: '',
  groupMembers: [],
}

function toFormValues(assignment) {
  const paidAt = assignment.subcontractorPaidAt
    ? new Date(assignment.subcontractorPaidAt)
    : null
  return {
    ...assignment,
    clientPrice:
      assignment.clientPrice != null && assignment.clientPrice !== ''
        ? String(assignment.clientPrice)
        : '',
    clientAdvance:
      assignment.clientAdvance != null && assignment.clientAdvance !== ''
        ? String(assignment.clientAdvance)
        : '',
    subcontractorPrice:
      assignment.subcontractorPrice != null && assignment.subcontractorPrice !== ''
        ? String(assignment.subcontractorPrice)
        : '',
    subPaidDate:
      paidAt && !isNaN(paidAt) ? toDateInputValue(paidAt) : '',
    subPaidTime:
      paidAt && !isNaN(paidAt) ? toTimeInputValue(paidAt) : '',
    isGroupAssignment: Boolean(assignment.isGroupAssignment),
    groupId: assignment.groupId || '',
    groupMembers: Array.isArray(assignment.groupMembers)
      ? assignment.groupMembers
      : [],
  }
}

function Field({ label, required, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      {children}
    </div>
  )
}

/**
 * Mutually exclusive Paid / Unpaid control.
 * Segmented buttons are clearer than a single checkbox that swaps labels.
 */
function PaymentStatusControl({ value, onChange, paidTone = 'emerald' }) {
  const paidActive =
    paidTone === 'emerald'
      ? 'bg-emerald-600 text-white shadow-sm'
      : 'bg-emerald-600 text-white shadow-sm'
  const unpaidActive = 'bg-amber-500 text-white shadow-sm'

  return (
    <div
      role="radiogroup"
      aria-label="Payment status"
      className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600"
    >
      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange(false)}
        className={`h-9 rounded-lg text-sm font-semibold transition-colors ${
          !value
            ? unpaidActive
            : 'text-slate-500 dark:text-slate-400 hover:bg-[var(--color-bg-elevated)]/80 dark:hover:bg-slate-600/50'
        }`}
      >
        Unpaid
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value}
        onClick={() => onChange(true)}
        className={`h-9 rounded-lg text-sm font-semibold transition-colors ${
          value
            ? paidActive
            : 'text-slate-500 dark:text-slate-400 hover:bg-[var(--color-bg-elevated)]/80 dark:hover:bg-slate-600/50'
        }`}
      >
        Paid
      </button>
    </div>
  )
}

const inputClass =
  'w-full h-10 px-3 text-sm rounded-lg bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-[var(--color-ink)] placeholder-[var(--color-mute)] focus:outline-none focus:border-[var(--color-ink)]'

export default function AssignmentForm({
  assignment,
  onSave,
  onClose,
  saving = false,
  clients = [],
  onCreateClient,
  modules = [],
  onCreateModule,
  groups = [],
  onCreateGroup,
  onUpdateGroup,
  subcontractors = [],
  onCreateSubcontractor,
  selfName = 'Me',
}) {
  const isEdit = !!assignment
  const [form, setForm] = useState(
    isEdit ? toFormValues(assignment) : { ...EMPTY_FORM, subPaidDate: '', subPaidTime: '' }
  )
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = prevOverflow
    }
  }, [onClose])

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function addMember(name) {
    const trimmed = (name || '').trim()
    if (!trimmed) return
    setForm((f) => {
      const exists = (f.groupMembers || []).some(
        (m) => m.toLowerCase() === trimmed.toLowerCase()
      )
      if (exists) return f
      return { ...f, groupMembers: [...(f.groupMembers || []), trimmed] }
    })
    setErrors((e) => ({ ...e, groupMembers: undefined }))
  }

  function removeMember(name) {
    setForm((f) => ({
      ...f,
      groupMembers: (f.groupMembers || []).filter(
        (m) => m.toLowerCase() !== name.toLowerCase()
      ),
    }))
  }

  function applyGroup(group) {
    if (!group) return
    const members =
      Array.isArray(group.members) && group.members.length > 0
        ? group.members
        : null
    const billing =
      (group.billingClient || '').trim() ||
      (members && members[0]) ||
      ''
    setForm((f) => ({
      ...f,
      isGroupAssignment: true,
      groupId: group.name || f.groupId,
      moduleCode: group.moduleCode || f.moduleCode,
      assignmentNumber: group.assignmentNumber || f.assignmentNumber,
      groupMembers: members || f.groupMembers,
      clientName: billing || f.clientName,
    }))
    setErrors((e) => ({
      ...e,
      groupMembers: undefined,
      clientName: undefined,
      moduleCode: undefined,
      assignmentNumber: undefined,
    }))
  }

  function validate() {
    const errs = {}
    if (!form.clientName.trim()) errs.clientName = 'Required'
    if (!form.moduleCode.trim()) errs.moduleCode = 'Required'
    if (!form.assignmentNumber.trim()) errs.assignmentNumber = 'Required'
    if (!form.dueDate) errs.dueDate = 'Required'
    if (form.isGroupAssignment && !(form.groupMembers || []).length) {
      errs.groupMembers = 'Add at least one client member for the group'
    }
    if (form.clientPrice !== '' && isNaN(Number(form.clientPrice))) {
      errs.clientPrice = 'Must be a number'
    }
    if (form.clientAdvance !== '' && isNaN(Number(form.clientAdvance))) {
      errs.clientAdvance = 'Must be a number'
    }
    const price = parseFloat(form.clientPrice) || 0
    const advance = parseFloat(form.clientAdvance) || 0
    if (form.clientAdvance !== '' && advance > price) {
      errs.clientAdvance = 'Advance cannot be more than client price'
    }
    if (form.subcontractorPrice !== '' && isNaN(Number(form.subcontractorPrice))) {
      errs.subcontractorPrice = 'Must be a number'
    }
    if (
      !form.subcontractorIsSelf &&
      form.subcontractorPaidStatus &&
      !form.subPaidDate
    ) {
      errs.subPaidDate = 'Select the date you paid the subcontractor'
    }
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    const isSelf = Boolean(form.subcontractorIsSelf)
    const subPaid = isSelf ? true : Boolean(form.subcontractorPaidStatus)
    const { subPaidDate, subPaidTime, ...formRest } = form
    const isGroup = Boolean(form.isGroupAssignment)
    const groupMembers = isGroup
      ? (form.groupMembers || []).map((m) => m.trim()).filter(Boolean)
      : []
    const groupId = isGroup ? (form.groupId || '').trim() : ''
    const record = {
      ...formRest,
      id: isEdit ? form.id : generateId(),
      clientName: form.clientName.trim(),
      moduleCode: form.moduleCode.trim(),
      assignmentNumber: form.assignmentNumber.trim(),
      clientPrice: form.clientPrice === '' ? 0 : parseFloat(form.clientPrice) || 0,
      clientAdvance: form.clientAdvance === '' ? 0 : parseFloat(form.clientAdvance) || 0,
      subcontractorIsSelf: isSelf,
      // Self-assigned ("ME"): keep 100% of the profit, no payout owed.
      subcontractorPrice: isSelf ? 0 : form.subcontractorPrice === '' ? 0 : parseFloat(form.subcontractorPrice) || 0,
      subcontractorPaidStatus: subPaid,
      subcontractorPaidAt: (() => {
        if (!subPaid) return null
        if (isSelf) {
          return form.subcontractorPaidAt || new Date().toISOString()
        }
        return (
          combineLocalDateTime(subPaidDate, subPaidTime || toTimeInputValue()) ||
          new Date().toISOString()
        )
      })(),
      subcontractorName: form.subcontractorName?.trim() || '',
      isGroupAssignment: isGroup,
      groupId,
      groupMembers,
      createdAt: isEdit ? form.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    setSubmitting(true)
    try {
      // Keep saved Group ID directory in sync when optional ID is present.
      if (isGroup && groupId && onUpdateGroup) {
        const existing = groups.find(
          (g) => g.name.trim().toLowerCase() === groupId.toLowerCase()
        )
        const template = {
          name: groupId,
          moduleCode: record.moduleCode,
          members: groupMembers,
          billingClient: record.clientName || '',
          assignmentNumber: record.assignmentNumber || '',
        }
        if (existing?.id) {
          await onUpdateGroup(existing.id, template)
        } else if (onCreateGroup) {
          await onCreateGroup(template)
        }
      }
      await onSave(record)
    } catch {
      // Error is surfaced by App error banner
    } finally {
      setSubmitting(false)
    }
  }

  const isBusy = saving || submitting

  const profit = calcProfit(form.clientPrice, form.subcontractorPrice)
  const remainingDue = calcClientOwes(
    form.clientPrice,
    form.clientAdvance,
    form.clientPaidStatus
  )
  const hasAdvance = (parseFloat(form.clientAdvance) || 0) > 0
  const profitColor =
    profit > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : profit < 0
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-500 dark:text-slate-400'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal shell — capped height so inner form can scroll */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-form-title"
        className="relative z-10 flex flex-col w-full max-w-2xl max-h-[min(92vh,880px)] rounded-2xl bg-[var(--color-bg-elevated)] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
      >
        {/* Sticky header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-700 shrink-0 bg-[var(--color-bg-elevated)]">
          <div className="flex items-center gap-2.5">
            {isEdit ? (
              <Save size={18} className="text-teal-500" />
            ) : (
              <Plus size={18} className="text-teal-500" />
            )}
            <h2 id="assignment-form-title" className="text-base font-bold text-slate-900 dark:text-white">
              {isEdit ? 'Edit Assignment' : 'New Assignment'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable form body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6">
            {/* Section: Group (optional) */}
            <section className="rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)]/60 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-line)] text-[var(--color-ink)]">
                    <UsersRound size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      Group assignment
                    </p>
                    <p className="text-[11px] text-[var(--color-mute)] mt-0.5">
                      Optional Group ID · member clients under that group · still 1 sub
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(form.isGroupAssignment)}
                  aria-label={form.isGroupAssignment ? 'Group assignment on' : 'Group assignment off'}
                  onClick={() => {
                    const next = !form.isGroupAssignment
                    setForm((f) => ({
                      ...f,
                      isGroupAssignment: next,
                      ...(next
                        ? {}
                        : { groupId: '', groupMembers: [] }),
                    }))
                    setErrors((e) => ({ ...e, groupMembers: undefined }))
                  }}
                  className={`relative inline-flex h-9 w-[4.25rem] items-center rounded-full border-2 px-1 transition-colors ${
                    form.isGroupAssignment
                      ? 'bg-[var(--color-signal)] border-[var(--color-signal)] justify-end'
                      : 'bg-[var(--color-bg-elevated)] border-[var(--color-line-strong)] justify-start'
                  }`}
                >
                  <span
                    className={`absolute text-[10px] font-bold uppercase tracking-wide ${
                      form.isGroupAssignment
                        ? 'left-2 text-zinc-950'
                        : 'right-2 text-[var(--color-mute)]'
                    }`}
                  >
                    {form.isGroupAssignment ? 'On' : 'Off'}
                  </span>
                  <span
                    className={`relative z-[1] h-6 w-6 rounded-full bg-white shadow-md ring-1 ring-black/10 shrink-0 ${
                      form.isGroupAssignment ? 'ml-auto' : ''
                    }`}
                  />
                </button>
              </div>

              {form.isGroupAssignment && (
                <div className="space-y-4 anim-fade">
                  <Field label="Group ID">
                    <GroupSelect
                      value={form.groupId}
                      items={groups}
                      onCreate={onCreateGroup}
                      onChange={(name) => set('groupId', name)}
                      onPick={applyGroup}
                      disabled={isBusy}
                    />
                    <p className="text-[11px] text-[var(--color-mute)] mt-1.5">
                      Pick a saved Group ID to fill members, billing client, module &amp; assignment no.
                    </p>
                  </Field>

                  <Field label="Group members (clients)">
                    <div className="flex flex-wrap gap-1.5 mb-2.5 min-h-[1.75rem]">
                      {(form.groupMembers || []).length === 0 ? (
                        <span className="text-xs text-[var(--color-mute)]">
                          No members yet — pick from the list below
                        </span>
                      ) : (
                        (form.groupMembers || []).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => removeMember(m)}
                            className="inline-flex items-start gap-1.5 max-w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--color-bg-elevated)] border border-[var(--color-line-strong)] text-[var(--color-ink)] hover:border-[var(--color-danger)] text-left"
                            title={`Remove ${m}`}
                          >
                            <span className="break-words whitespace-normal leading-snug">{m}</span>
                            <X size={12} className="opacity-60 shrink-0 mt-0.5" />
                          </button>
                        ))
                      )}
                    </div>
                    <ClientSelect
                      value=""
                      items={clients.filter(
                        (c) =>
                          !(form.groupMembers || []).some(
                            (m) => m.toLowerCase() === c.name.toLowerCase()
                          )
                      )}
                      variant="client"
                      placeholder="Add a client member…"
                      onCreate={async (name) => {
                        const created = await onCreateClient?.(name)
                        addMember(created?.name || name)
                        return created
                      }}
                      onChange={(name) => {
                        if (name) addMember(name)
                      }}
                    />
                    <p className="text-[11px] text-[var(--color-mute)] mt-1.5">
                      Full names stay visible in the list — tap a chip to remove
                    </p>
                    {errors.groupMembers && (
                      <p className="text-xs text-rose-500 mt-1">{errors.groupMembers}</p>
                    )}
                  </Field>
                </div>
              )}
            </section>

            {/* Section: Assignment Info */}
            <section>
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                Assignment Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={form.isGroupAssignment ? 'Billing client' : 'Client Name'} required>
                  <ClientSelect
                    value={form.clientName}
                    items={clients}
                    variant="client"
                    onCreate={onCreateClient}
                    hasError={Boolean(errors.clientName)}
                    onChange={(name) => set('clientName', name)}
                  />
                  {errors.clientName && (
                    <p className="text-xs text-rose-500 mt-1">{errors.clientName}</p>
                  )}
                  {form.isGroupAssignment && (form.groupMembers || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(form.groupMembers || []).map((m) => (
                        <button
                          key={`bill-${m}`}
                          type="button"
                          onClick={() => set('clientName', m)}
                          className={`text-[11px] px-2 py-0.5 rounded-md border ${
                            form.clientName.toLowerCase() === m.toLowerCase()
                              ? 'chip-active'
                              : 'chip-idle'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </Field>

                <Field label="Module Code" required>
                  <ClientSelect
                    value={form.moduleCode}
                    items={modules}
                    variant="module"
                    onCreate={onCreateModule}
                    hasError={Boolean(errors.moduleCode)}
                    onChange={(name) => set('moduleCode', name)}
                  />
                  {errors.moduleCode && (
                    <p className="text-xs text-rose-500 mt-1">{errors.moduleCode}</p>
                  )}
                </Field>

                <Field label="Assignment No." required>
                  <input
                    className={`${inputClass} ${errors.assignmentNumber ? 'border-rose-400 focus:ring-rose-500/50' : ''}`}
                    placeholder="e.g. Assignment 01"
                    value={form.assignmentNumber}
                    onChange={(e) => set('assignmentNumber', e.target.value)}
                  />
                  {errors.assignmentNumber && (
                    <p className="text-xs text-rose-500 mt-1">{errors.assignmentNumber}</p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Which assignment for this module — Assignment 01, 02, …
                  </p>
                </Field>

                <Field label="Date Received">
                  <input
                    type="date"
                    className={inputClass}
                    value={form.dateReceived}
                    onChange={(e) => set('dateReceived', e.target.value)}
                  />
                </Field>

                <Field label="Due Date" required>
                  <input
                    type="date"
                    className={`${inputClass} ${errors.dueDate ? 'border-rose-400 focus:ring-rose-500/50' : ''}`}
                    value={form.dueDate}
                    onChange={(e) => set('dueDate', e.target.value)}
                  />
                  {errors.dueDate && (
                    <p className="text-xs text-rose-500 mt-1">{errors.dueDate}</p>
                  )}
                </Field>

                <Field label="Assignment Status">
                  <select
                    className={inputClass}
                    value={form.assignmentStatus}
                    onChange={(e) => set('assignmentStatus', e.target.value)}
                  >
                    <option>Pending</option>
                    <option>In Progress</option>
                    <option>Completed</option>
                  </select>
                </Field>
              </div>
            </section>

            {/* Section: Client */}
            <section>
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                Client Payment
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Client Price (LKR)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={`${inputClass} ${errors.clientPrice ? 'border-rose-400 focus:ring-rose-500/50' : ''}`}
                    placeholder="Leave blank if TBD"
                    value={form.clientPrice}
                    onChange={(e) => set('clientPrice', e.target.value)}
                  />
                  {errors.clientPrice && (
                    <p className="text-xs text-rose-500 mt-1">{errors.clientPrice}</p>
                  )}
                </Field>

                <Field label="Client Advance (LKR)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={`${inputClass} ${errors.clientAdvance ? 'border-rose-400 focus:ring-rose-500/50' : ''}`}
                    placeholder="Advance received"
                    value={form.clientAdvance}
                    onChange={(e) => set('clientAdvance', e.target.value)}
                  />
                  {errors.clientAdvance && (
                    <p className="text-xs text-rose-500 mt-1">{errors.clientAdvance}</p>
                  )}
                  {hasAdvance && !errors.clientAdvance && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 font-medium">
                      {form.clientPaidStatus
                        ? 'Fully paid — remaining due is LKR 0.00'
                        : `Remaining due after advance: ${formatCurrency(remainingDue)}`}
                    </p>
                  )}
                </Field>

                <Field label="Client Payment Status">
                  <PaymentStatusControl
                    value={form.clientPaidStatus}
                    onChange={(paid) => set('clientPaidStatus', paid)}
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Default is Unpaid. Advance reduces what the client still owes.
                    Tap Paid only after the full balance is paid.
                  </p>
                </Field>
              </div>
            </section>

            {/* Section: Subcontractor */}
            <section>
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                Subcontractor
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Subcontractor Name">
                  <SubcontractorSelect
                    value={form.subcontractorName}
                    isSelf={form.subcontractorIsSelf}
                    selfName={selfName}
                    subcontractors={subcontractors}
                    onCreate={onCreateSubcontractor}
                    onChange={({ name, isSelf }) => {
                      setForm((f) => ({
                        ...f,
                        subcontractorName: name,
                        subcontractorIsSelf: isSelf,
                        ...(isSelf
                          ? { subcontractorPrice: '', subcontractorPaidStatus: true }
                          : {}),
                      }))
                    }}
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Pick <span className="font-semibold">ME</span> if you do it yourself, or add a
                    subcontractor to your list.
                  </p>
                </Field>

                {form.subcontractorIsSelf ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 dark:bg-zinc-800 border border-teal-100 dark:border-zinc-700/50">
                    <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 dark:bg-teal-900/40 flex items-center justify-center shrink-0">
                      <UserCheck size={18} className="text-zinc-900 dark:text-zinc-100 dark:text-zinc-300" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 dark:text-teal-200">
                        Self-assigned
                      </p>
                      <p className="text-xs text-zinc-900 dark:text-zinc-100/80 dark:text-zinc-200/70">
                        No payout — you keep 100% of the profit.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <Field label="Subcontractor Price (LKR)">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className={`${inputClass} ${errors.subcontractorPrice ? 'border-rose-400 focus:ring-rose-500/50' : ''}`}
                        placeholder="Leave blank if TBD"
                        value={form.subcontractorPrice}
                        onChange={(e) => set('subcontractorPrice', e.target.value)}
                      />
                      {errors.subcontractorPrice && (
                        <p className="text-xs text-rose-500 mt-1">{errors.subcontractorPrice}</p>
                      )}
                    </Field>

                    <Field label="Sub Payment Status">
                      <PaymentStatusControl
                        value={form.subcontractorPaidStatus}
                        onChange={(paid) => {
                          if (paid) {
                            const now = new Date()
                            setForm((f) => ({
                              ...f,
                              subcontractorPaidStatus: true,
                              subPaidDate: f.subPaidDate || toDateInputValue(now),
                              subPaidTime: f.subPaidTime || toTimeInputValue(now),
                            }))
                            setErrors((e) => ({ ...e, subPaidDate: undefined }))
                          } else {
                            setForm((f) => ({
                              ...f,
                              subcontractorPaidStatus: false,
                              subPaidDate: '',
                              subPaidTime: '',
                              subcontractorPaidAt: null,
                            }))
                          }
                        }}
                      />
                      <p className="text-[11px] text-slate-400 mt-1.5">
                        Default is Unpaid. Tap Paid after you pay the subcontractor — then set the date.
                      </p>
                    </Field>

                    {form.subcontractorPaidStatus && (
                      <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/15 border border-emerald-100 dark:border-emerald-800/40">
                        <Field label="Paid on" required>
                          <input
                            type="date"
                            className={`${inputClass} ${errors.subPaidDate ? 'border-rose-400 focus:ring-rose-500/50' : ''}`}
                            value={form.subPaidDate || ''}
                            onChange={(e) => {
                              const next = e.target.value
                              setForm((f) => ({
                                ...f,
                                subPaidDate: next,
                                // Selecting a date stamps the current time (still editable).
                                subPaidTime: next ? toTimeInputValue() : '',
                              }))
                              setErrors((err) => ({ ...err, subPaidDate: undefined }))
                            }}
                          />
                          {errors.subPaidDate && (
                            <p className="text-xs text-rose-500 mt-1">{errors.subPaidDate}</p>
                          )}
                        </Field>
                        <Field label="Time">
                          <input
                            type="time"
                            className={inputClass}
                            value={form.subPaidTime || ''}
                            onChange={(e) => set('subPaidTime', e.target.value)}
                          />
                          <p className="text-[11px] text-slate-400 mt-1.5">
                            Auto-filled when you pick the date · you can edit it
                          </p>
                        </Field>
                        {form.subPaidDate && (
                          <p className="sm:col-span-2 text-xs text-emerald-700 dark:text-emerald-300">
                            Will record:{' '}
                            {formatDateTime(
                              combineLocalDateTime(
                                form.subPaidDate,
                                form.subPaidTime || toTimeInputValue()
                              )
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>

            {/* Profit Preview */}
            <div className="p-4 rounded-xl bg-[var(--color-bg)] dark:bg-slate-700/30 border border-slate-200 dark:border-slate-600">
              <div className="flex items-center gap-2">
                <Calculator size={15} className="text-slate-400" />
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Profit Preview
                </span>
              </div>
              <p className={`text-xl font-bold mt-1 ${profitColor}`}>
                {formatCurrency(profit)}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatCurrency(form.clientPrice || 0, { optional: true })} (client) −{' '}
                {formatCurrency(form.subcontractorPrice || 0, { optional: true })} (sub)
              </p>
            </div>

            {/* Notes */}
            <Field label="Notes">
              <textarea
                className={`${inputClass} h-24 py-2.5 resize-none`}
                placeholder="Any additional details..."
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
              />
            </Field>
          </div>

          {/* Sticky footer actions — always visible */}
          <div className="shrink-0 flex gap-3 px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-[var(--color-bg-elevated)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="flex-1 h-11 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="flex-1 h-11 rounded-xl text-sm font-semibold bg-[var(--color-accent)] text-[var(--color-accent-fg)] hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {isEdit ? <Save size={16} /> : <Plus size={16} />}
              {isBusy ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
