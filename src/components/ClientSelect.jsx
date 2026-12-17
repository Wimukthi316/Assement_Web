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
  placeholder,
}) {
  const isModule = variant === 'module'
  const Icon = isModule ? BookOpen : User
  const labels = isModule
    ? {
        placeholder: placeholder || 'Select or add a module code',
        search: 'Search or type a module code…',
        empty: 'No saved modules yet. Type a code to add one.',
        add: (q) => `Add “${q}” to my modules`,
        clear: 'Clear module',
      }
    : {
        placeholder: placeholder || 'Select or add a client',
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
      <Icon size={14} className="text-[var(--color-mute)] shrink-0" />
      <span className="text-left text-[var(--color-ink)] break-words whitespace-normal leading-snug">
        {value}
      </span>
    </span>
  ) : (
    <span className="text-[var(--color-mute)]">{labels.placeholder}</span>
  )

  const rowBase =
    'flex items-start gap-2.5 w-full px-3 py-2.5 text-sm text-left transition-colors'

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full min-h-10 px-3 py-2 flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg)] border text-sm focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-ink)_16%,transparent)] focus:border-[var(--color-ink)] ${
          hasError
            ? 'border-rose-400 focus:ring-rose-500/50'
            : 'border-[var(--color-line-strong)]'
        }`}
      >
        <span className="min-w-0 flex-1 text-left">{triggerLabel}</span>
        <ChevronDown
          size={16}
          className={`text-[var(--color-mute)] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 mt-1.5 w-full rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-bg-elevated)] shadow-2xl shadow-black/25 dark:shadow-black/60 overflow-hidden ring-1 ring-black/5 dark:ring-white/10"
        >
          <div className="p-2 border-b border-[var(--color-line)] bg-[color-mix(in_oklab,var(--color-bg)_55%,var(--color-bg-elevated))]">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-mute)]"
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
                className="w-full h-9 pl-8 pr-3 text-sm rounded-lg bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-[var(--color-ink)] placeholder-[var(--color-mute)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-ink)_16%,transparent)]"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {filtered.length > 0 ? (
              filtered.map((c) => {
                const selected = value.trim().toLowerCase() === c.name.trim().toLowerCase()
                return (
                  <button
                    key={c.id || c.name}
                    type="button"
                    onClick={() => pick(c.name)}
                    title={c.name}
                    className={`${rowBase} ${
                      selected
                        ? 'bg-[color-mix(in_oklab,var(--color-signal)_12%,transparent)]'
                        : 'hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)]'
                    }`}
                  >
                    <Icon size={14} className="text-[var(--color-mute)] shrink-0 mt-0.5" />
                    <span className="flex-1 text-[var(--color-ink)] break-words whitespace-normal leading-snug font-medium">
                      {c.name}
                    </span>
                    {selected && <Check size={15} className="text-[var(--color-signal)] shrink-0 mt-0.5" />}
                  </button>
                )
              })
            ) : (
              !canAdd && (
                <p className="px-3 py-3 text-xs text-[var(--color-mute)] text-center">{labels.empty}</p>
              )
            )}

            {canAdd && (
              <button
                type="button"
                onClick={handleAdd}
                disabled={creating}
                className={`${rowBase} text-[var(--color-signal)] hover:bg-[color-mix(in_oklab,var(--color-signal)_10%,transparent)] font-semibold disabled:opacity-60`}
              >
                {creating ? (
                  <Loader2 size={14} className="animate-spin shrink-0 mt-0.5" />
                ) : (
                  <Plus size={14} className="shrink-0 mt-0.5" />
                )}
                <span className="break-words whitespace-normal leading-snug">{labels.add(query.trim())}</span>
              </button>
            )}
          </div>

          <div className="border-t border-[var(--color-line)] p-1.5 bg-[color-mix(in_oklab,var(--color-bg)_40%,transparent)]">
            <button
              type="button"
              onClick={clearSelection}
              className={`${rowBase} text-[var(--color-mute)] hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)] rounded-lg`}
            >
              <X size={14} className="shrink-0 mt-0.5" />
              {labels.clear}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
