import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, User, BookOpen, Plus, Check, X, Loader2 } from 'lucide-react'

/**
 * Searchable saved-name picker for clients or module codes.
 */
export default function ClientSelect({
  value = '',
  items = [],
  onChange,
  onCreate,
  className = '',
  hasError = false,
  variant = 'client', // 'client' | 'module'
}) {
  const isModule = variant === 'module'
  const Icon = isModule ? BookOpen : User
  const labels = isModule
    ? {
        placeholder: 'Select or add a module code',
        search: 'Search or type a module code…',
        empty: 'No saved modules yet. Type a code to add one.',
        add: (q) => `Add “${q}” to my modules`,
        clear: 'Clear module',
      }
    : {
        placeholder: 'Select or add a client',
        search: 'Search or type a new name…',
        empty: 'No saved clients yet. Type a name to add one.',
        add: (q) => `Add “${q}” to my clients`,
        clear: 'Clear client',
      }

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const wrapRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => inputRef.current?.focus(), 20)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
      clearTimeout(t)
    }
  }, [open])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!q) return items
    return items.filter((c) => c.name.toLowerCase().includes(q))
  }, [items, q])

  const exactExists = useMemo(
    () => items.some((c) => c.name.trim().toLowerCase() === q),
    [items, q]
  )
  const canAdd = q.length > 0 && !exactExists

  function pick(name) {
    onChange?.(name)
    setOpen(false)
    setQuery('')
  }

  function clearSelection() {
    onChange?.('')
    setOpen(false)
    setQuery('')
  }

  async function handleAdd() {
    const name = query.trim()
    if (!name || creating) return
    setCreating(true)
    try {
      const created = await onCreate?.(name)
      pick(created?.name || name)
    } catch {
      // Parent surfaces the error
    } finally {
      setCreating(false)
    }
  }

  const triggerLabel = value ? (
    <span className="flex items-center gap-2 min-w-0">
      <Icon size={14} className="text-slate-400 shrink-0" />
      <span className="truncate text-slate-800 dark:text-slate-100">{value}</span>
    </span>
  ) : (
    <span className="text-slate-400">{labels.placeholder}</span>
  )

  const rowBase =
    'flex items-center gap-2 w-full px-3 py-2 text-sm text-left transition-colors'

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full h-10 px-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg)] dark:bg-slate-700/50 border text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 focus:border-zinc-900 dark:focus:border-zinc-100 ${
          hasError
            ? 'border-rose-400 focus:ring-rose-500/50'
            : 'border-slate-200 dark:border-slate-600'
        }`}
      >
        <span className="min-w-0 flex-1 text-left">{triggerLabel}</span>
        <ChevronDown
          size={16}
          className={`text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-30 mt-1.5 w-full rounded-xl bg-[var(--color-bg-elevated)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden"
        >
          <div className="p-2 border-b border-slate-100 dark:border-slate-700">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (canAdd) handleAdd()
                    else if (filtered.length === 1) pick(filtered[0].name)
                  }
                }}
                placeholder={labels.search}
                className="w-full h-9 pl-8 pr-3 text-sm rounded-lg bg-[var(--color-bg)] dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto overscroll-contain py-1">
            {filtered.length > 0 ? (
              filtered.map((c) => {
                const selected = value.trim().toLowerCase() === c.name.trim().toLowerCase()
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pick(c.name)}
                    className={`${rowBase} hover:bg-[var(--color-bg)] dark:hover:bg-slate-700/40`}
                  >
                    <Icon size={14} className="text-slate-400 shrink-0" />
                    <span className="truncate flex-1 text-slate-700 dark:text-slate-200">{c.name}</span>
                    {selected && <Check size={15} className="text-teal-500 shrink-0" />}
                  </button>
                )
              })
            ) : (
              !canAdd && (
                <p className="px-3 py-3 text-xs text-slate-400 text-center">{labels.empty}</p>
              )
            )}

            {canAdd && (
              <button
                type="button"
                onClick={handleAdd}
                disabled={creating}
                className={`${rowBase} text-zinc-900 dark:text-zinc-100 dark:text-zinc-300 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-800 font-medium disabled:opacity-60`}
              >
                {creating ? (
                  <Loader2 size={14} className="animate-spin shrink-0" />
                ) : (
                  <Plus size={14} className="shrink-0" />
                )}
                <span className="truncate">{labels.add(query.trim())}</span>
              </button>
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-slate-700 p-1">
            <button
              type="button"
              onClick={clearSelection}
              className={`${rowBase} text-slate-500 dark:text-slate-400 hover:bg-[var(--color-bg)] dark:hover:bg-slate-700/40 rounded-lg`}
            >
              <X size={14} className="shrink-0" />
              {labels.clear}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
