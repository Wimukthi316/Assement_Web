import { useEffect, useRef, useState } from 'react'
import { X, Plus, Trash2, Contact, BookOpen, Loader2, Search, Pencil, Check } from 'lucide-react'
import ConfirmDialog from './ConfirmDialog.jsx'

/**
 * One place for saved Clients and Module codes (two tabs).
 */
export default function ClientManager({
  clients = [],
  modules = [],
  onCreateClient,
  onUpdateClient,
  onDeleteClient,
  onCreateModule,
  onUpdateModule,
  onDeleteModule,
  onClose,
  initialTab = 'clients',
}) {
  const [tab, setTab] = useState(initialTab === 'modules' ? 'modules' : 'clients')
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState(null)
  /** Pending confirm: { type: 'single'|'bulk', id?, name?, ids? } */
  const [pendingDelete, setPendingDelete] = useState(null)
  const inputRef = useRef(null)
  const editInputRef = useRef(null)

  const isModules = tab === 'modules'
  const list = isModules ? modules : clients
  const onCreate = isModules ? onCreateModule : onCreateClient
  const onUpdate = isModules ? onUpdateModule : onUpdateClient
  const onDelete = isModules ? onDeleteModule : onDeleteClient
  const itemLabel = isModules ? 'module' : 'client'
  const itemLabelPlural = isModules ? 'modules' : 'clients'

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        if (pendingDelete) {
          setPendingDelete(null)
          return
        }
        if (editingId) {
          setEditingId(null)
          setEditName('')
          return
        }
        if (selectedIds.size > 0) {
          setSelectedIds(new Set())
          return
        }
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => inputRef.current?.focus(), 30)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      clearTimeout(t)
    }
  }, [onClose, editingId, selectedIds.size, pendingDelete])

  useEffect(() => {
    if (editingId) {
      const t = setTimeout(() => {
        editInputRef.current?.focus()
        editInputRef.current?.select()
      }, 20)
      return () => clearTimeout(t)
    }
  }, [editingId])

  useEffect(() => {
    setName('')
    setQuery('')
    setError(null)
    setEditingId(null)
    setEditName('')
    setSelectedIds(new Set())
  }, [tab])

  // Drop selections that no longer exist in the list
  useEffect(() => {
    const alive = new Set(list.map((c) => c.id))
    setSelectedIds((prev) => {
      let changed = false
      const next = new Set()
      for (const id of prev) {
        if (alive.has(id)) next.add(id)
        else changed = true
      }
      return changed ? next : prev
    })
  }, [list])

  const q = query.trim().toLowerCase()
  const filtered = q ? list.filter((c) => c.name.toLowerCase().includes(q)) : list
  const filteredIds = filtered.map((c) => c.id)
  const selectedCount = selectedIds.size
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id))
  const someFilteredSelected = filteredIds.some((id) => selectedIds.has(id))
  const busy = Boolean(savingId) || Boolean(deletingId) || bulkDeleting

  async function handleAdd(e) {
    e?.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || adding) return
    setAdding(true)
    setError(null)
    try {
      await onCreate?.(trimmed)
      setName('')
      inputRef.current?.focus()
    } catch (err) {
      setError(err?.message || `Could not add ${itemLabel}`)
    } finally {
      setAdding(false)
    }
  }

  function startEdit(c) {
    setError(null)
    setEditingId(c.id)
    setEditName(c.name)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditName('')
  }

  async function handleSaveEdit(e) {
    e?.preventDefault()
    if (!editingId || savingId) return
    const trimmed = editName.trim()
    if (!trimmed) {
      setError('Name is required')
      return
    }

    const current = list.find((c) => c.id === editingId)
    if (current && current.name.trim().toLowerCase() === trimmed.toLowerCase()) {
      cancelEdit()
      return
    }

    setSavingId(editingId)
    setError(null)
    try {
      await onUpdate?.(editingId, trimmed)
      cancelEdit()
    } catch (err) {
      setError(err?.message || `Could not rename ${itemLabel}`)
    } finally {
      setSavingId(null)
    }
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAllFiltered() {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allFilteredSelected) {
        for (const id of filteredIds) next.delete(id)
      } else {
        for (const id of filteredIds) next.add(id)
      }
      return next
    })
  }

  function requestDeleteOne(item) {
    setPendingDelete({ type: 'single', id: item.id, name: item.name })
  }

  function requestBulkDelete() {
    const ids = [...selectedIds]
    if (ids.length === 0) return
    setPendingDelete({ type: 'bulk', ids })
  }

  async function confirmPendingDelete() {
    if (!pendingDelete || deletingId || bulkDeleting) return

    if (pendingDelete.type === 'single') {
      const id = pendingDelete.id
      if (editingId === id) cancelEdit()
      setDeletingId(id)
      setError(null)
      try {
        await onDelete?.(id)
        setSelectedIds((prev) => {
          if (!prev.has(id)) return prev
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        setPendingDelete(null)
      } catch (err) {
        setError(err?.message || `Could not remove ${itemLabel}`)
      } finally {
        setDeletingId(null)
      }
      return
    }

    const ids = pendingDelete.ids || []
    if (ids.length === 0) {
      setPendingDelete(null)
      return
    }
    if (editingId && ids.includes(editingId)) cancelEdit()
    setBulkDeleting(true)
    setError(null)
    const failed = []
    for (const id of ids) {
      try {
        await onDelete?.(id)
      } catch {
        failed.push(id)
      }
    }
    setSelectedIds(new Set(failed))
    setBulkDeleting(false)
    if (failed.length > 0) {
      setError(
        `Could not remove ${failed.length} ${failed.length === 1 ? itemLabel : itemLabelPlural}. Try again.`
      )
    } else {
      setPendingDelete(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div
        className="absolute inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="directory-manager-title"
        className="relative z-10 flex flex-col w-full max-w-lg max-h-[min(90vh,760px)] rounded-2xl bg-[var(--color-bg-elevated)] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <div className="flex items-center gap-2.5">
            <Contact size={18} className="text-teal-500" />
            <div>
              <h2 id="directory-manager-title" className="text-base font-bold text-slate-900 dark:text-white">
                Clients & Modules
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saved lists for the Add Assignment dropdowns
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 sm:px-6 pt-3 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-700/60">
            <button
              type="button"
              onClick={() => setTab('clients')}
              className={`flex items-center justify-center gap-1.5 h-9 rounded-lg text-sm font-semibold transition-colors ${
                !isModules
                  ? 'bg-[var(--color-bg-elevated)] text-zinc-900 dark:text-zinc-100 dark:text-zinc-200 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Contact size={14} />
              Clients
              <span className="text-[11px] tabular-nums opacity-70">{clients.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('modules')}
              className={`flex items-center justify-center gap-1.5 h-9 rounded-lg text-sm font-semibold transition-colors ${
                isModules
                  ? 'bg-[var(--color-bg-elevated)] text-zinc-900 dark:text-zinc-100 dark:text-zinc-200 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <BookOpen size={14} />
              Modules
              <span className="text-[11px] tabular-nums opacity-70">{modules.length}</span>
            </button>
          </div>
        </div>

        <div className="px-5 sm:px-6 pt-3 pb-3 shrink-0">
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              ref={inputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isModules ? 'Add a module code…' : 'Add a client name…'}
              maxLength={120}
              className="flex-1 h-10 px-3 text-sm rounded-xl bg-[var(--color-bg)] dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 focus:border-zinc-900 dark:focus:border-zinc-100"
            />
            <button
              type="submit"
              disabled={!name.trim() || adding}
              className="flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold bg-[var(--color-accent)] text-[var(--color-accent-fg)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              {adding ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Add
            </button>
          </form>
          {error && <p className="text-xs text-rose-500 mt-2">{error}</p>}
        </div>

        {list.length > 6 && (
          <div className="px-5 sm:px-6 pb-2 shrink-0">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="w-full h-9 pl-8 pr-3 text-sm rounded-lg bg-[var(--color-bg)] dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
              />
            </div>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="px-5 sm:px-6 pb-2 shrink-0 flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                ref={(el) => {
                  if (el) el.indeterminate = someFilteredSelected && !allFilteredSelected
                }}
                onChange={toggleSelectAllFiltered}
                disabled={busy}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-500 text-zinc-900 dark:text-zinc-100 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
              />
              {allFilteredSelected ? 'Deselect all' : 'Select all'}
              {q ? ' (shown)' : ''}
            </label>
            {selectedCount > 0 && (
              <span className="text-xs text-slate-400 tabular-nums">
                {selectedCount} selected
              </span>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 pb-5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center">
              {isModules ? (
                <BookOpen size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              ) : (
                <Contact size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              )}
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {list.length === 0
                  ? isModules
                    ? 'No modules yet. Add your first code above.'
                    : 'No clients yet. Add your first one above.'
                  : 'No matches for your search.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {filtered.map((c) => {
                const isEditing = editingId === c.id
                const isSaving = savingId === c.id
                const isSelected = selectedIds.has(c.id)

                return (
                  <li
                    key={c.id}
                    className={`flex items-center gap-2 py-2.5 ${
                      isSelected ? 'bg-zinc-100 dark:bg-zinc-800/60 dark:bg-teal-900/15 -mx-2 px-2 rounded-lg' : ''
                    }`}
                  >
                    {!isEditing && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(c.id)}
                        disabled={busy}
                        aria-label={`Select ${c.name}`}
                        className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-500 text-zinc-900 dark:text-zinc-100 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20 shrink-0"
                      />
                    )}
                    <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center shrink-0 text-xs font-bold text-slate-500 dark:text-slate-300 uppercase">
                      {(isEditing ? editName : c.name).charAt(0) || '?'}
                    </span>

                    {isEditing ? (
                      <form onSubmit={handleSaveEdit} className="flex-1 flex items-center gap-1.5 min-w-0">
                        <input
                          ref={editInputRef}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={120}
                          disabled={isSaving}
                          className="flex-1 min-w-0 h-9 px-2.5 text-sm rounded-lg bg-[var(--color-bg)] dark:bg-slate-700/50 border border-teal-300 dark:border-zinc-900 dark:border-zinc-100 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
                        />
                        <button
                          type="submit"
                          disabled={!editName.trim() || isSaving}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors disabled:opacity-50"
                          title="Save"
                        >
                          {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          disabled={isSaving}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                          title="Cancel"
                        >
                          <X size={14} />
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleSelect(c.id)}
                          disabled={busy}
                          className="flex-1 text-left text-sm text-slate-700 dark:text-slate-200 truncate disabled:opacity-50"
                        >
                          {c.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          disabled={busy}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:text-zinc-100 dark:hover:text-zinc-300 transition-colors disabled:opacity-50"
                          title="Rename"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteOne(c)}
                          disabled={busy}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors disabled:opacity-50"
                          title="Remove"
                        >
                          {deletingId === c.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="shrink-0 px-5 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-700 bg-[var(--color-bg)] dark:bg-slate-800/60 space-y-2">
          {selectedCount > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={requestBulkDelete}
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-2 h-9 px-3 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
              >
                {bulkDeleting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Trash2 size={15} />
                )}
                Delete {selectedCount} selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                disabled={busy}
                className="h-9 px-3 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-[var(--color-bg-elevated)] dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
              >
                Clear
              </button>
            </div>
          )}
          <p className="text-[11px] text-slate-400">
            Select modules (or clients) to delete in bulk. Renaming updates matching assignments;
            removing a name won’t delete those assignments.
          </p>
        </div>
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title={
            pendingDelete.type === 'single'
              ? `Remove this ${itemLabel}?`
              : `Remove ${pendingDelete.ids?.length || 0} ${
                  (pendingDelete.ids?.length || 0) === 1 ? itemLabel : itemLabelPlural
                }?`
          }
          message={
            pendingDelete.type === 'single'
              ? `“${pendingDelete.name}” will be removed from your saved list. Assignments that use this name will not be deleted.`
              : `Selected ${itemLabelPlural} will be removed from your saved list. Assignments that use these names will not be deleted.`
          }
          confirmLabel="Delete"
          cancelLabel="Cancel"
          confirmVariant="danger"
          loading={Boolean(deletingId) || bulkDeleting}
          onCancel={() => {
            if (!deletingId && !bulkDeleting) setPendingDelete(null)
          }}
          onConfirm={confirmPendingDelete}
        />
      )}
    </div>
  )
}
