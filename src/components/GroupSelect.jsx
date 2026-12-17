import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, UsersRound, Plus, Check, X, Loader2 } from 'lucide-react'

/**
 * Optional Group ID picker (Mel-19 style). Selecting a saved group returns the full record
 * so Add Assignment can fill members, billing client, module, and assignment number.
 */
export default function GroupSelect({
  value = '',
  items = [],
  onChange,
  onPick,
  onCreate,
  className = '',
  disabled = false,
}) {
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
    return items.filter((g) => g.name.toLowerCase().includes(q))
  }, [items, q])

  const exactExists = useMemo(
    () => items.some((g) => g.name.trim().toLowerCase() === q),
    [items, q]
  )
  const canAdd = q.length > 0 && !exactExists

  function pick(groupOrName) {
    if (typeof groupOrName === 'string') {
      onChange?.(groupOrName)
      onPick?.(null)
    } else {
      onChange?.(groupOrName.name)
      onPick?.(groupOrName)
    }
    setOpen(false)
    setQuery('')
  }

  function clearSelection() {
    onChange?.('')
    onPick?.(null)
    setOpen(false)
    setQuery('')
  }

  async function handleAdd() {
    const name = query.trim()
    if (!name || creating) return
    setCreating(true)
    try {
      const created = await onCreate?.({
        name,
        moduleCode: '',
        members: [],
        billingClient: '',
        assignmentNumber: '',
      })
      pick(
        created || {
          name,
          moduleCode: '',
          members: [],
          billingClient: '',
          assignmentNumber: '',
        }
      )
    } catch {
      // Parent surfaces the error
    } finally {
      setCreating(false)
    }
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="w-full h-10 px-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 focus:border-zinc-900 dark:focus:border-zinc-100 disabled:opacity-50"
      >
        {value ? (
          <span className="flex items-center gap-2 min-w-0">
            <UsersRound size={14} className="text-[var(--color-mute)] shrink-0" />
            <span className="truncate font-mono font-semibold text-[var(--color-ink)]">
              {value}
            </span>
          </span>
        ) : (
          <span className="text-[var(--color-mute)]">Select or add a Group ID (optional)</span>
        )}
        <ChevronDown size={14} className="text-[var(--color-mute)] shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-line-strong)] shadow-2xl shadow-black/25 dark:shadow-black/60 overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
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
                  if (e.key === 'Enter' && canAdd) {
                    e.preventDefault()
                    handleAdd()
                  }
                }}
                placeholder="Search Mel-19, Mel-20…"
                className="w-full h-9 pl-8 pr-3 text-sm rounded-lg bg-[var(--color-bg)] border border-[var(--color-line-strong)] text-[var(--color-ink)] placeholder-[var(--color-mute)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-ink)_16%,transparent)]"
              />
            </div>
          </div>

          <ul className="max-h-72 overflow-y-auto py-1">
            {filtered.map((g) => {
              const active = value && g.name.toLowerCase() === value.toLowerCase()
              return (
                <li key={g.id || g.name}>
                  <button
                    type="button"
                    onClick={() => pick(g)}
                    title={g.name}
                    className={`w-full flex items-start gap-2.5 px-3 py-2.5 text-left text-sm ${
                      active
                        ? 'bg-[color-mix(in_oklab,var(--color-signal)_12%,transparent)]'
                        : 'hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)]'
                    }`}
                  >
                    <UsersRound size={14} className="mt-0.5 text-[var(--color-mute)] shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="font-mono font-semibold text-[var(--color-ink)] block break-words whitespace-normal leading-snug">
                        {g.name}
                      </span>
                      <span className="text-[11px] text-[var(--color-mute)] block mt-0.5 break-words whitespace-normal">
                        {g.billingClient ? `Bill ${g.billingClient}` : 'No billing client'}
                        {' · '}
                        {g.moduleCode ? g.moduleCode : 'No module'}
                        {g.assignmentNumber ? ` · ${g.assignmentNumber}` : ''}
                        {' · '}
                        {(g.members || []).length} member
                        {(g.members || []).length !== 1 ? 's' : ''}
                      </span>
                    </span>
                    {active && <Check size={14} className="text-[var(--color-signal)] shrink-0 mt-0.5" />}
                  </button>
                </li>
              )
            })}

            {filtered.length === 0 && !canAdd && (
              <li className="px-3 py-4 text-xs text-center text-[var(--color-mute)]">
                No saved groups yet. Add templates in Groups, or type a new Group ID here.
              </li>
            )}

            {canAdd && (
              <li>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={creating}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-[var(--color-signal)] hover:bg-[var(--color-bg)] disabled:opacity-50"
                >
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  Add “{query.trim()}” as Group ID
                </button>
              </li>
            )}
          </ul>

          {value && (
            <div className="border-t border-[var(--color-line)] p-1.5">
              <button
                type="button"
                onClick={clearSelection}
                className="w-full flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs text-[var(--color-mute)] hover:bg-[var(--color-bg)]"
              >
                <X size={12} />
                Clear Group ID
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
