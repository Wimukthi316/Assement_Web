import { useEffect, useRef, useState } from 'react'
import { X, Plus, Trash2, Contact, BookOpen, Loader2, Search, Pencil, Check } from 'lucide-react'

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
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState(null)
  const inputRef = useRef(null)
  const editInputRef = useRef(null)

  const isModules = tab === 'modules'
  const list = isModules ? modules : clients
  const onCreate = isModules ? onCreateModule : onCreateClient
  const onUpdate = isModules ? onUpdateModule : onUpdateClient
  const onDelete = isModules ? onDeleteModule : onDeleteClient

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null)
          setEditName('')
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
  }, [onClose, editingId])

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
  }, [tab])

  const q = query.trim().toLowerCase()
  const filtered = q ? list.filter((c) => c.name.toLowerCase().includes(q)) : list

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
      setError(err?.message || `Could not add ${isModules ? 'module' : 'client'}`)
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
      setError(err?.message || `Could not rename ${isModules ? 'module' : 'client'}`)
    } finally {
      setSavingId(null)
    }
  }

  async function handleDelete(id) {
    if (editingId === id) cancelEdit()
    setDeletingId(id)
    setError(null)
    try {
      await onDelete?.(id)
    } catch (err) {
      setError(err?.message || `Could not remove ${isModules ? 'module' : 'client'}`)
    } finally {
      setDeletingId(null)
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
        className="relative z-10 flex flex-col w-full max-w-lg max-h-[min(90vh,760px)] rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <div className="flex items-center gap-2.5">
            <Contact size={18} className="text-indigo-500" />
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
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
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
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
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
              className="flex-1 h-10 px-3 text-sm rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={!name.trim() || adding}
              className="flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors shrink-0"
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
                className="w-full h-9 pl-8 pr-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>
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

                return (
                  <li key={c.id} className="flex items-center gap-2 py-2.5">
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
                          className="flex-1 min-w-0 h-9 px-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-700/50 border border-indigo-300 dark:border-indigo-600 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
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
                        <span className="flex-1 text-sm text-slate-700 dark:text-slate-200 truncate">
                          {c.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          disabled={Boolean(savingId) || Boolean(deletingId)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors disabled:opacity-50"
                          title="Rename"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          disabled={deletingId === c.id || Boolean(savingId)}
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

        <div className="shrink-0 px-5 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
          <p className="text-[11px] text-slate-400">
            Renaming updates matching assignments too. Removing a name won’t delete those assignments.
          </p>
        </div>
      </div>
    </div>
  )
}
