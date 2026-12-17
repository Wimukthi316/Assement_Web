import { Search, SlidersHorizontal, ArrowUpDown, X } from 'lucide-react'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Pending', label: 'Pending' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Completed', label: 'Completed' },
]

const PAYMENT_OPTIONS = [
  { value: 'all', label: 'All Payments' },
  { value: 'clientUnpaid', label: 'Client Unpaid' },
  { value: 'subUnpaid', label: 'Sub Unpaid' },
  { value: 'anyUnpaid', label: 'Any Unpaid' },
]

const ASSIGNMENT_OPTIONS = [
  { value: 'all', label: 'All Assignments' },
  { value: 'unassigned', label: 'Unassigned' },
  { value: 'self', label: 'Self / ME' },
  { value: 'group', label: 'Group jobs' },
  { value: 'solo', label: 'Solo jobs' },
]

const DATE_OPTIONS = [
  { value: 'all', label: 'All Dates' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming' },
]

const SORT_OPTIONS = [
  { value: 'dueDate', label: 'Due Date' },
  { value: 'dateReceived', label: 'Date Received' },
  { value: 'clientPrice', label: 'Client Price' },
  { value: 'profit', label: 'Profit' },
]

function Select({ value, onChange, options, className = '' }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`h-9 pl-3 pr-8 text-sm rounded-lg bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-ink)] cursor-pointer shrink-0 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export default function FilterBar({ filters, setFilters, sortConfig, setSortConfig, resultCount }) {
  const hasActiveFilters =
    filters.status !== 'all' ||
    filters.payment !== 'all' ||
    filters.assignment !== 'all' ||
    filters.date !== 'all' ||
    filters.search !== ''

  function clearFilters() {
    setFilters({ status: 'all', payment: 'all', assignment: 'all', date: 'all', search: '' })
  }

  function toggleSortDir() {
    setSortConfig((s) => ({ ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }))
  }

  return (
    <div className="panel rounded-2xl p-4 overflow-hidden">
      <div className="flex flex-col gap-3">
        <div className="relative w-full">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-mute)] pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search client, module, group, members, notes…"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            className="field !pl-9 !h-9"
          />
        </div>

        <div className="scroll-x flex items-center gap-2 pb-1">
          <SlidersHorizontal size={15} className="text-[var(--color-mute)] shrink-0" />

          <Select
            value={filters.status}
            onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
            options={STATUS_OPTIONS}
          />
          <Select
            value={filters.payment}
            onChange={(v) => setFilters((f) => ({ ...f, payment: v }))}
            options={PAYMENT_OPTIONS}
          />
          <Select
            value={filters.assignment}
            onChange={(v) => setFilters((f) => ({ ...f, assignment: v }))}
            options={ASSIGNMENT_OPTIONS}
          />
          <Select
            value={filters.date}
            onChange={(v) => setFilters((f) => ({ ...f, date: v }))}
            options={DATE_OPTIONS}
          />

          <div className="w-px h-6 bg-[var(--color-line)] shrink-0 mx-1" />

          <ArrowUpDown size={15} className="text-[var(--color-mute)] shrink-0" />
          <Select
            value={sortConfig.key}
            onChange={(v) => setSortConfig((s) => ({ ...s, key: v }))}
            options={SORT_OPTIONS}
          />
          <button type="button" onClick={toggleSortDir} className="btn-ghost !h-9" title="Toggle sort direction">
            {sortConfig.dir === 'asc' ? 'Asc' : 'Desc'}
          </button>

          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="btn-ghost !h-9 !text-[var(--color-danger)]">
              <X size={14} />
              Clear
            </button>
          )}

          <span className="ml-auto text-xs text-[var(--color-mute)] tabular-nums whitespace-nowrap shrink-0">
            {resultCount} result{resultCount !== 1 ? 's' : ''}
          </span>
        </div>
      </div>
    </div>
  )
}
