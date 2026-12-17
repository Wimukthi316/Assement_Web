import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  UsersRound,
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Bookmark,
} from 'lucide-react'
import {
  fetchGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  fetchClients,
  fetchModules,
  createClient,
  createModule,
} from '../services/api.js'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import MobileBottomNav from '../components/MobileBottomNav.jsx'
import ClientSelect from '../components/ClientSelect.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { LoadingState, ErrorBanner } from '../components/StatusMessages.jsx'

const EMPTY = {
  name: '',
  members: [],
  billingClient: '',
  moduleCode: '',
  assignmentNumber: '',
}

export default function GroupClustersPage() {
  const { user } = useAuth()
  const [groups, setGroups] = useState([])
  const [clients, setClients] = useState([])
  const [modules, setModules] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [memberDraft, setMemberDraft] = useState('')
  const [formErrors, setFormErrors] = useState({})
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [g, c, m] = await Promise.all([
        fetchGroups(),
        fetchClients(),
        fetchModules(),
      ])
      setGroups(Array.isArray(g) ? g : [])
      setClients(Array.isArray(c) ? c : [])
      setModules(Array.isArray(m) ? m : [])
    } catch (err) {
      setError(err.message || 'Failed to load groups')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return groups
    return groups.filter((g) => {
      const hay = [
        g.name,
        g.billingClient,
        g.moduleCode,
        g.assignmentNumber,
        ...(Array.isArray(g.members) ? g.members : []),
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [groups, query])

  function resetForm() {
    setForm(EMPTY)
    setEditingId(null)
    setMemberDraft('')
    setFormErrors({})
    setShowForm(false)
  }

  function startCreate() {
    setForm(EMPTY)
    setEditingId(null)
    setFormErrors({})
    setShowForm(true)
  }

  function startEdit(g) {
    setEditingId(g.id)
    setForm({
      name: g.name || '',
      members: Array.isArray(g.members) ? [...g.members] : [],
      billingClient: g.billingClient || '',
      moduleCode: g.moduleCode || '',
      assignmentNumber: g.assignmentNumber || '',
    })
    setFormErrors({})
    setShowForm(true)
  }

  function addMember(name) {
    const trimmed = (name || '').trim()
    if (!trimmed) return
    setForm((f) => {
      if ((f.members || []).some((m) => m.toLowerCase() === trimmed.toLowerCase())) return f
      return { ...f, members: [...(f.members || []), trimmed] }
    })
    setMemberDraft('')
    setFormErrors((e) => ({ ...e, members: undefined }))
  }

  async function addMemberFromDraft() {
    const name = memberDraft.trim()
    if (!name) return
    try {
      const existing = clients.find((c) => c.name.toLowerCase() === name.toLowerCase())
      if (existing) {
        addMember(existing.name)
        return
      }
      const created = await handleCreateClient(name)
      addMember(created?.name || name)
    } catch {
      addMember(name)
    }
  }

  function removeMember(name) {
    setForm((f) => ({
      ...f,
      members: (f.members || []).filter((m) => m.toLowerCase() !== name.toLowerCase()),
    }))
  }

  function validate() {
    const errs = {}
    if (!form.name.trim()) errs.name = 'Group ID required'
    if (!(form.members || []).length) errs.members = 'Add at least one member client'
    if (!form.billingClient.trim()) errs.billingClient = 'Billing client required'
    if (!form.moduleCode.trim()) errs.moduleCode = 'Module code required'
    if (!form.assignmentNumber.trim()) errs.assignmentNumber = 'Assignment No. required'
    return errs
  }

  async function handleSave(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setFormErrors(errs)
      return
    }
    setSaving(true)
    setError(null)
    const payload = {
      name: form.name.trim(),
      members: form.members,
      billingClient: form.billingClient.trim(),
      moduleCode: form.moduleCode.trim(),
      assignmentNumber: form.assignmentNumber.trim(),
    }
    try {
      if (editingId) {
        const updated = await updateGroup(editingId, payload)
        const { assignmentsUpdated, ...record } = updated
        setGroups((prev) =>
          [...prev.map((g) => (g.id === editingId ? { ...g, ...record } : g))].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        )
      } else {
        const created = await createGroup(payload)
        setGroups((prev) => {
          if (prev.some((g) => g.id === created.id)) {
            return prev.map((g) => (g.id === created.id ? { ...g, ...created } : g))
          }
          return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        })
      }
      // Keep address books fresh if new names were typed
      try {
        const [c, m] = await Promise.all([fetchClients(), fetchModules()])
        setClients(Array.isArray(c) ? c : [])
        setModules(Array.isArray(m) ? m : [])
      } catch {
        /* non-fatal */
      }
      resetForm()
    } catch (err) {
      setError(err.message || 'Failed to save group')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setSaving(true)
    setError(null)
    try {
      await deleteGroup(deleteTarget.id)
      setGroups((prev) => prev.filter((g) => g.id !== deleteTarget.id))
      if (editingId === deleteTarget.id) resetForm()
      setDeleteTarget(null)
    } catch (err) {
      setError(err.message || 'Failed to delete group')
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateClient(name) {
    const created = await createClient(name)
    setClients((prev) => {
      if (prev.some((c) => c.id === created.id)) return prev
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }

  async function handleCreateModule(name) {
    const created = await createModule(name)
    setModules((prev) => {
      if (prev.some((m) => m.id === created.id)) return prev
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }

  return (
    <div className="app-shell with-mobile-nav">
      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-[color-mix(in_oklab,var(--color-bg)_86%,transparent)] backdrop-blur-md">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Link to="/" className="btn-ghost">
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Board</span>
            </Link>
            <div className="flex items-center gap-3 min-w-0 border-l border-[var(--color-line)] pl-3 sm:pl-4">
              <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-ink)] text-[var(--color-accent-fg)] shrink-0">
                <UsersRound size={18} />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl text-[var(--color-ink)] leading-none truncate">
                  Groups
                </h1>
                <p className="text-xs text-[var(--color-mute)] mt-1 truncate">
                  Save Group IDs — pick one in Add Assignment to auto-fill
                </p>
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5 anim-fade">
        {error && <ErrorBanner message={error} onRetry={load} onDismiss={() => setError(null)} />}

        {loading ? (
          <LoadingState message="Loading groups..." />
        ) : (
          <>
            <section className="panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center gap-3 anim-rise">
              <div className="relative flex-1 min-w-[14rem]">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-mute)] pointer-events-none"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Group ID, member, module…"
                  className="field !pl-10 !h-10"
                />
              </div>
              <p className="text-xs text-[var(--color-mute)] tabular-nums">
                {filtered.length} saved group{filtered.length !== 1 ? 's' : ''}
              </p>
              <button type="button" onClick={startCreate} className="btn-primary">
                <Plus size={15} />
                New group
              </button>
            </section>

            {showForm && (
              <section className="panel rounded-2xl p-4 sm:p-5 space-y-4 anim-rise anim-rise-1">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="label-caps !mb-1">
                      {editingId ? 'Edit group template' : 'New group template'}
                    </p>
                    <p className="text-xs text-[var(--color-mute)]">
                      These fields fill Add Assignment when you pick this Group ID
                    </p>
                  </div>
                  <button type="button" onClick={resetForm} className="btn-ghost !h-9" disabled={saving}>
                    <X size={14} />
                    Close
                  </button>
                </div>

                <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="label-caps !mb-0">Group ID *</label>
                    <input
                      className="field"
                      placeholder="e.g. Mel-19 / ITSU3009_MEL_19"
                      value={form.name}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, name: e.target.value }))
                        setFormErrors((err) => ({ ...err, name: undefined }))
                      }}
                      disabled={saving}
                    />
                    {formErrors.name && (
                      <p className="text-xs text-rose-500">{formErrors.name}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-3">
                    <div>
                      <label className="label-caps !mb-0">Group members (clients) *</label>
                      <p className="text-[11px] text-[var(--color-mute)] mt-1">
                        Pick from your list, or type a name below
                      </p>
                    </div>

                    {(form.members || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)] p-2.5">
                        {form.members.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => removeMember(m)}
                            className="inline-flex items-start gap-1.5 max-w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--color-bg-elevated)] border border-[var(--color-line-strong)] text-[var(--color-ink)] hover:border-[var(--color-danger)] text-left"
                            title={`Remove ${m}`}
                          >
                            <span className="break-words leading-snug">{m}</span>
                            <X size={12} className="opacity-60 shrink-0 mt-0.5" />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--color-mute)] px-0.5">No members yet</p>
                    )}

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-[var(--color-ink-soft)]">
                        From client list
                      </p>
                      <ClientSelect
                        value=""
                        items={clients.filter(
                          (c) =>
                            !(form.members || []).some(
                              (m) => m.toLowerCase() === c.name.toLowerCase()
                            )
                        )}
                        placeholder={
                          (form.members || []).length
                            ? 'Add another member…'
                            : 'Search & pick a client…'
                        }
                        onCreate={async (name) => {
                          const created = await handleCreateClient(name)
                          addMember(created?.name || name)
                          return created
                        }}
                        onChange={(name) => {
                          if (name) addMember(name)
                        }}
                      />
                    </div>

                    <div className="relative flex items-center gap-3 py-0.5">
                      <div className="h-px flex-1 bg-[var(--color-line)]" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-mute)] shrink-0">
                        or type a name
                      </span>
                      <div className="h-px flex-1 bg-[var(--color-line)]" />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <input
                          className="field flex-1"
                          placeholder="Full client name…"
                          value={memberDraft}
                          onChange={(e) => setMemberDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              addMemberFromDraft()
                            }
                          }}
                          disabled={saving}
                        />
                        <button
                          type="button"
                          className="btn-ghost !h-10 shrink-0 px-4"
                          onClick={addMemberFromDraft}
                          disabled={saving || !memberDraft.trim()}
                        >
                          <Plus size={15} />
                          Add
                        </button>
                      </div>
                      <p className="text-[11px] text-[var(--color-mute)]">
                        Press Enter or Add · new names save to your client list · tap a chip to remove
                      </p>
                    </div>

                    {formErrors.members && (
                      <p className="text-xs text-rose-500">{formErrors.members}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="label-caps !mb-0">Billing client *</label>
                    <ClientSelect
                      value={form.billingClient}
                      items={clients}
                      onCreate={handleCreateClient}
                      hasError={Boolean(formErrors.billingClient)}
                      onChange={(name) => {
                        setForm((f) => ({ ...f, billingClient: name }))
                        setFormErrors((err) => ({ ...err, billingClient: undefined }))
                      }}
                    />
                    {(form.members || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {form.members.map((m) => (
                          <button
                            key={`bill-${m}`}
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, billingClient: m }))}
                            className={`text-[11px] px-2 py-1 rounded-md border max-w-full break-words text-left ${
                              form.billingClient.toLowerCase() === m.toLowerCase()
                                ? 'chip-active'
                                : 'chip-idle'
                            }`}
                            title={`Use ${m} as billing client`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                    {formErrors.billingClient && (
                      <p className="text-xs text-rose-500">{formErrors.billingClient}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="label-caps !mb-0">Module Code *</label>
                    <ClientSelect
                      value={form.moduleCode}
                      items={modules}
                      variant="module"
                      onCreate={handleCreateModule}
                      hasError={Boolean(formErrors.moduleCode)}
                      onChange={(name) => {
                        setForm((f) => ({ ...f, moduleCode: name }))
                        setFormErrors((err) => ({ ...err, moduleCode: undefined }))
                      }}
                    />
                    {formErrors.moduleCode && (
                      <p className="text-xs text-rose-500">{formErrors.moduleCode}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="label-caps !mb-0">Assignment No. *</label>
                    <input
                      className="field"
                      placeholder="e.g. Assignment 01"
                      value={form.assignmentNumber}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, assignmentNumber: e.target.value }))
                        setFormErrors((err) => ({ ...err, assignmentNumber: undefined }))
                      }}
                      disabled={saving}
                    />
                    {formErrors.assignmentNumber && (
                      <p className="text-xs text-rose-500">{formErrors.assignmentNumber}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap gap-2 justify-end pt-2 border-t border-[var(--color-line)]">
                    <button type="button" className="btn-ghost" onClick={resetForm} disabled={saving}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary" disabled={saving}>
                      {saving ? <Loader2 size={15} className="animate-spin" /> : <Bookmark size={15} />}
                      {editingId ? 'Update group' : 'Save group'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-line-strong)] px-6 py-16 text-center">
                <UsersRound size={28} className="mx-auto text-[var(--color-mute)] mb-3 opacity-50" />
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  {query.trim() ? `No groups match “${query.trim()}”` : 'No saved groups yet'}
                </p>
                <p className="text-xs text-[var(--color-mute)] mt-1.5 max-w-md mx-auto">
                  Create Mel-19 style templates here. In Add Assignment, pick the Group ID to
                  auto-fill members, billing client, module, and assignment number.
                </p>
                {!showForm && (
                  <button type="button" onClick={startCreate} className="btn-primary mt-5 mx-auto">
                    <Plus size={15} />
                    New group
                  </button>
                )}
              </div>
            ) : (
              <section className="panel rounded-2xl overflow-hidden anim-rise anim-rise-2">
                <ul className="divide-y divide-[var(--color-line)]">
                  {filtered.map((g) => (
                    <li
                      key={g.id}
                      className="px-4 sm:px-5 py-4 flex flex-wrap items-start gap-3 hover:bg-[color-mix(in_oklab,var(--color-ink)_3%,transparent)]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-mono font-bold text-[var(--color-ink)] break-all">
                          {g.name}
                        </p>
                        <p className="text-xs text-[var(--color-mute)] mt-1">
                          Billing:{' '}
                          <span className="text-[var(--color-ink-soft)] font-medium">
                            {g.billingClient || '—'}
                          </span>
                          {' · '}
                          Module:{' '}
                          <span className="font-mono">{g.moduleCode || '—'}</span>
                          {' · '}
                          #{' '}
                          <span className="font-medium">{g.assignmentNumber || '—'}</span>
                        </p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {(g.members || []).length === 0 ? (
                            <span className="text-[11px] text-[var(--color-mute)]">No members</span>
                          ) : (
                            (g.members || []).map((m) => (
                              <span
                                key={m}
                                className="inline-flex max-w-full px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--color-bg)] border border-[var(--color-line)] text-[var(--color-ink)] break-words"
                              >
                                {m}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          className="btn-ghost !h-9"
                          onClick={() => startEdit(g)}
                          title="Edit group"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost !h-9 !text-[var(--color-danger)]"
                          onClick={() => setDeleteTarget(g)}
                          title="Delete group"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>

      <MobileBottomNav />

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete ${deleteTarget.name}?`}
          message="Removes this Group ID from your saved templates. Existing assignments are not deleted."
          confirmLabel="Delete"
          confirmVariant="danger"
          loading={saving}
          onCancel={() => !saving && setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}
