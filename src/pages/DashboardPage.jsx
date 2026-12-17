import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Plus, RotateCcw, PackageCheck, Users, Undo2, Contact, Layers } from 'lucide-react'
import {
  calcSummary,
  applyFilters,
  getTabCounts,
  getCurrentAssignments,
  getHistoryAssignments,
  getSeasonGroups,
  getSettlementStats,
  BLOCKER_LABELS,
  formatCurrency,
} from '../utils/helpers.js'
import {
  fetchAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  importAssignments,
  migrateLegacyData,
  resetSeason,
  restoreSeason,
  archiveSettled,
  deleteSeason,
  fetchSubcontractors,
  createSubcontractor,
  updateSubcontractor,
  deleteSubcontractor,
  fetchClients,
  createClient,
  updateClient,
  deleteClient,
  fetchModules,
  createModule,
  updateModule,
  deleteModule,
  fetchGroups,
  createGroup,
  updateGroup,
} from '../services/api.js'
import Header from '../components/Header.jsx'
import MobileBottomNav from '../components/MobileBottomNav.jsx'
import SummaryCards from '../components/SummaryCards.jsx'
import TabNavigation from '../components/TabNavigation.jsx'
import SeasonPicker from '../components/SeasonPicker.jsx'
import FilterBar from '../components/FilterBar.jsx'
import AssignmentTable from '../components/AssignmentTable.jsx'
import AssignmentForm from '../components/AssignmentForm.jsx'
import SubcontractorManager from '../components/SubcontractorManager.jsx'
import ClientManager from '../components/ClientManager.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { LoadingState, ErrorBanner } from '../components/StatusMessages.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const DEFAULT_FILTERS = {
  status: 'all',
  payment: 'all',
  assignment: 'all',
  date: 'all',
  search: '',
}
const DEFAULT_SORT = { key: 'dueDate', dir: 'asc' }

export default function DashboardPage() {
  const { user } = useAuth()
  const selfName = user?.displayName || user?.email?.split('@')[0] || 'Me'
  const [assignments, setAssignments] = useState([])
  const [subcontractors, setSubcontractors] = useState([])
  const [clients, setClients] = useState([])
  const [modules, setModules] = useState([])
  const [groups, setGroups] = useState([])
  const [showSubManager, setShowSubManager] = useState(false)
  const [showClientManager, setShowClientManager] = useState(false)
  const [directoryTab, setDirectoryTab] = useState('clients')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [undoAction, setUndoAction] = useState(null)

  const [activeTab, setActiveTab] = useState('active')
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [sortConfig, setSortConfig] = useState(DEFAULT_SORT)
  const [showForm, setShowForm] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [togglingId, setTogglingId] = useState(null)
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [showSettledConfirm, setShowSettledConfirm] = useState(false)
  const [seasonToDelete, setSeasonToDelete] = useState(null)
  const [seasonToRestore, setSeasonToRestore] = useState(null)
  const [selectedSeasonId, setSelectedSeasonId] = useState(null)

  const migrationAttempted = useRef(false)
  const isHistoryTab = activeTab === 'history'

  const loadAssignments = useCallback(async () => {
    if (!user) return

    setLoading(true)
    setError(null)
    try {
      const data = await fetchAssignments()
      setAssignments(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load assignments')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    loadAssignments()
  }, [user, loadAssignments])

  useEffect(() => {
    if (!undoAction?.expiresAt) return
    const ms = Math.max(0, undoAction.expiresAt - Date.now())
    const t = setTimeout(() => setUndoAction(null), ms)
    return () => clearTimeout(t)
  }, [undoAction])

  const loadSubcontractors = useCallback(async () => {
    if (!user) return
    try {
      const data = await fetchSubcontractors()
      setSubcontractors(Array.isArray(data) ? data : [])
    } catch {
      // Non-fatal: the dropdown still works with ME + inline add.
    }
  }, [user])

  const loadClients = useCallback(async () => {
    if (!user) return
    try {
      const data = await fetchClients()
      setClients(Array.isArray(data) ? data : [])
    } catch {
      // Non-fatal: dropdown still works with inline add.
    }
  }, [user])

  const loadModules = useCallback(async () => {
    if (!user) return
    try {
      const data = await fetchModules()
      setModules(Array.isArray(data) ? data : [])
    } catch {
      // Non-fatal: dropdown still works with inline add.
    }
  }, [user])

  const loadGroups = useCallback(async () => {
    if (!user) return
    try {
      const data = await fetchGroups()
      setGroups(Array.isArray(data) ? data : [])
    } catch {
      // Non-fatal: group picker still works with inline add.
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    loadSubcontractors()
    loadClients()
    loadModules()
    loadGroups()
  }, [user, loadSubcontractors, loadClients, loadModules, loadGroups])

  const handleCreateSubcontractor = useCallback(async (name) => {
    const created = await createSubcontractor(name)
    setSubcontractors((prev) => {
      if (prev.some((s) => s.id === created.id)) return prev
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }, [])

  const handleUpdateSubcontractor = useCallback(async (id, name) => {
    const updated = await updateSubcontractor(id, name)
    const { assignmentsUpdated = 0, ...record } = updated
    setSubcontractors((prev) =>
      [...prev.map((s) => (s.id === id ? { ...s, ...record } : s))].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    )
    // Rename syncs matching assignment names on the server — refresh the list.
    if (assignmentsUpdated > 0) {
      await loadAssignments()
    }
    return updated
  }, [loadAssignments])

  const handleDeleteSubcontractor = useCallback(async (id) => {
    await deleteSubcontractor(id)
    setSubcontractors((prev) => prev.filter((s) => s.id !== id))
  }, [])

  const handleCreateClient = useCallback(async (name) => {
    const created = await createClient(name)
    setClients((prev) => {
      if (prev.some((c) => c.id === created.id)) return prev
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }, [])

  const handleUpdateClient = useCallback(async (id, name) => {
    const updated = await updateClient(id, name)
    const { assignmentsUpdated = 0, ...record } = updated
    setClients((prev) =>
      [...prev.map((c) => (c.id === id ? { ...c, ...record } : c))].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    )
    if (assignmentsUpdated > 0) {
      await loadAssignments()
    }
    return updated
  }, [loadAssignments])

  const handleDeleteClient = useCallback(async (id) => {
    await deleteClient(id)
    setClients((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const handleCreateModule = useCallback(async (name) => {
    const created = await createModule(name)
    setModules((prev) => {
      if (prev.some((m) => m.id === created.id)) return prev
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    })
    return created
  }, [])

  const handleUpdateModule = useCallback(async (id, name) => {
    const updated = await updateModule(id, name)
    const { assignmentsUpdated = 0, ...record } = updated
    setModules((prev) =>
      [...prev.map((m) => (m.id === id ? { ...m, ...record } : m))].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    )
    if (assignmentsUpdated > 0) {
      await loadAssignments()
    }
    return updated
  }, [loadAssignments])

  const handleDeleteModule = useCallback(async (id) => {
    await deleteModule(id)
    setModules((prev) => prev.filter((m) => m.id !== id))
  }, [])

  const handleCreateGroup = useCallback(
    async ({
      name,
      moduleCode = '',
      members = [],
      billingClient = '',
      assignmentNumber = '',
    }) => {
      const created = await createGroup({
        name,
        moduleCode,
        members,
        billingClient,
        assignmentNumber,
      })
      setGroups((prev) => {
        if (prev.some((g) => g.id === created.id)) {
          return prev.map((g) => (g.id === created.id ? { ...g, ...created } : g))
        }
        return [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      })
      return created
    },
    []
  )

  const handleUpdateGroup = useCallback(
    async (id, { name, moduleCode, members, billingClient, assignmentNumber }) => {
      const updated = await updateGroup(id, {
        name,
        moduleCode,
        members,
        billingClient,
        assignmentNumber,
      })
      const { assignmentsUpdated = 0, ...record } = updated
      setGroups((prev) =>
        [...prev.map((g) => (g.id === id ? { ...g, ...record } : g))].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      )
      if (assignmentsUpdated > 0) {
        await loadAssignments()
      }
      return updated
    },
    [loadAssignments]
  )

  useEffect(() => {
    if (!user) return
    if (migrationAttempted.current) return
    migrationAttempted.current = true

    migrateLegacyData()
      .then((result) => {
        if (result?.migrated > 0) {
          loadAssignments()
        }
      })
      .catch(() => {
        // Migration is optional; ignore failures silently
      })
  }, [user, loadAssignments])

  const currentAssignments = useMemo(() => getCurrentAssignments(assignments), [assignments])
  const historyAssignments = useMemo(() => getHistoryAssignments(assignments), [assignments])
  const seasonGroups = useMemo(() => getSeasonGroups(historyAssignments), [historyAssignments])

  // When entering History, default to newest season (or keep selection if still valid)
  useEffect(() => {
    if (!isHistoryTab) return
    if (!seasonGroups.length) {
      setSelectedSeasonId(null)
      return
    }
    const stillValid =
      selectedSeasonId === 'all' ||
      seasonGroups.some((s) => s.seasonId === selectedSeasonId)
    if (!stillValid) {
      setSelectedSeasonId(seasonGroups[0].seasonId)
    }
  }, [isHistoryTab, seasonGroups, selectedSeasonId])

  const selectedSeason = useMemo(() => {
    if (!isHistoryTab || !selectedSeasonId || selectedSeasonId === 'all') return null
    return seasonGroups.find((s) => s.seasonId === selectedSeasonId) || null
  }, [isHistoryTab, selectedSeasonId, seasonGroups])

  const summaryScope = useMemo(() => {
    if (!isHistoryTab) return currentAssignments
    if (selectedSeasonId === 'all' || !selectedSeasonId) return historyAssignments
    if (selectedSeason) return selectedSeason.assignments
    return historyAssignments
  }, [
    isHistoryTab,
    currentAssignments,
    historyAssignments,
    selectedSeasonId,
    selectedSeason,
  ])

  const settlement = useMemo(
    () => getSettlementStats(currentAssignments),
    [currentAssignments]
  )

  const summary = useMemo(() => calcSummary(summaryScope), [summaryScope])
  const tabCounts = useMemo(() => getTabCounts(assignments), [assignments])

  const filteredAssignments = useMemo(
    () => applyFilters(assignments, filters, sortConfig, activeTab, selectedSeasonId),
    [assignments, filters, sortConfig, activeTab, selectedSeasonId]
  )

  async function handleSave(record) {
    setSaving(true)
    setError(null)
    try {
      const exists = Boolean(record?.id && assignments.some((a) => a.id === record.id))
      let saved
      if (exists) {
        // Allowlisted fields only — server ignores archive/season/userId.
        const {
          id,
          dateReceived,
          clientName,
          moduleCode,
          assignmentNumber,
          dueDate,
          clientPrice,
          clientAdvance,
          clientPaidStatus,
          subcontractorIsSelf,
          subcontractorName,
          subcontractorPrice,
          subcontractorPaidStatus,
          subcontractorPaidAt,
          assignmentStatus,
          notes,
          isGroupAssignment,
          groupId,
          groupMembers,
        } = record
        saved = await updateAssignment({
          id,
          dateReceived,
          clientName,
          moduleCode,
          assignmentNumber,
          dueDate,
          clientPrice,
          clientAdvance,
          clientPaidStatus,
          subcontractorIsSelf,
          subcontractorName,
          subcontractorPrice,
          subcontractorPaidStatus,
          subcontractorPaidAt,
          assignmentStatus,
          notes,
          isGroupAssignment,
          groupId,
          groupMembers,
        })
      } else {
        saved = await createAssignment(record)
      }

      setAssignments((prev) => {
        if (exists) {
          // Keep season/archive flags from prior row if a stale response omits them.
          return prev.map((a) =>
            a.id === saved.id
              ? {
                  ...a,
                  ...saved,
                  isArchived: saved.isArchived ?? a.isArchived,
                  archivedAt:
                    saved.archivedAt !== undefined ? saved.archivedAt : a.archivedAt,
                  seasonId: saved.seasonId !== undefined ? saved.seasonId : a.seasonId,
                }
              : a
          )
        }
        return [saved, ...prev]
      })
      setShowForm(false)
      setEditingAssignment(null)
      if (!exists && isHistoryTab) {
        setActiveTab('active')
      }
    } catch (err) {
      setError(err.message || 'Failed to save assignment')
      throw err
    } finally {
      setSaving(false)
    }
  }

  function handleEdit(assignment) {
    setEditingAssignment(assignment)
    setShowForm(true)
  }

  async function handleTogglePayment(assignment, field, extras = {}) {
    if (!assignment?.id || togglingId) return
    if (field !== 'clientPaidStatus' && field !== 'subcontractorPaidStatus') return

    const nextValue = !assignment[field]
    // Patch only the payment fields — never resend the full stale document.
    const payload = {
      id: assignment.id,
      [field]: nextValue,
    }

    if (field === 'subcontractorPaidStatus') {
      payload.subcontractorPaidAt = nextValue
        ? extras.paidAt || new Date().toISOString()
        : null
    }

    setTogglingId(assignment.id)
    setError(null)
    try {
      const saved = await updateAssignment(payload)
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === saved.id
            ? {
                ...a,
                ...saved,
                isArchived: saved.isArchived ?? a.isArchived,
                archivedAt:
                  saved.archivedAt !== undefined ? saved.archivedAt : a.archivedAt,
                seasonId: saved.seasonId !== undefined ? saved.seasonId : a.seasonId,
              }
            : a
        )
      )
    } catch (err) {
      setError(err.message || 'Failed to update payment status')
    } finally {
      setTogglingId(null)
    }
  }

  async function handleStatusChange(assignment, nextStatus) {
    if (!assignment?.id || togglingId) return
    if (!['Pending', 'In Progress', 'Completed'].includes(nextStatus)) return
    if (assignment.assignmentStatus === nextStatus) return

    setTogglingId(assignment.id)
    setError(null)
    try {
      const saved = await updateAssignment({
        id: assignment.id,
        assignmentStatus: nextStatus,
      })
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === saved.id
            ? {
                ...a,
                ...saved,
                isArchived: saved.isArchived ?? a.isArchived,
                archivedAt:
                  saved.archivedAt !== undefined ? saved.archivedAt : a.archivedAt,
                seasonId: saved.seasonId !== undefined ? saved.seasonId : a.seasonId,
              }
            : a
        )
      )
    } catch (err) {
      setError(err.message || 'Failed to update status')
    } finally {
      setTogglingId(null)
    }
  }

  function handleDeleteRequest(id) {
    setDeleteId(id)
  }

  async function handleDeleteConfirm() {
    setSaving(true)
    setError(null)
    try {
      await deleteAssignment(deleteId)
      setAssignments((prev) => prev.filter((a) => a.id !== deleteId))
      setDeleteId(null)
    } catch (err) {
      setError(err.message || 'Failed to delete assignment')
    } finally {
      setSaving(false)
    }
  }

  async function handleRestoreSeasonConfirm() {
    if (!seasonToRestore) return
    setSaving(true)
    setError(null)
    setSuccessMessage(null)
    setUndoAction(null)
    try {
      const result = await restoreSeason(seasonToRestore.seasonId)
      await loadAssignments()
      setSeasonToRestore(null)
      setActiveTab('active')
      setSelectedSeasonId(null)
      setSuccessMessage(
        result.message ||
          `Restored ${result.restoredCount} assignment(s) to the current season.`
      )
    } catch (err) {
      setError(err.message || 'Failed to restore season')
    } finally {
      setSaving(false)
    }
  }

  async function handleUndoArchive() {
    if (!undoAction?.seasonId || saving) return
    setSaving(true)
    setError(null)
    try {
      const result = await restoreSeason(undoAction.seasonId)
      await loadAssignments()
      setUndoAction(null)
      setActiveTab('active')
      setSelectedSeasonId(null)
      setSuccessMessage(
        result.message ||
          `Undid archive — restored ${result.restoredCount} assignment(s).`
      )
    } catch (err) {
      setError(err.message || 'Failed to undo')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteSeasonConfirm() {
    if (!seasonToDelete) return
    setSaving(true)
    setError(null)
    setSuccessMessage(null)
    try {
      const result = await deleteSeason(seasonToDelete.seasonId)
      setAssignments((prev) =>
        prev.filter((a) => {
          // Keep current-season rows; drop only the deleted History season.
          if (a.isArchived !== true) return true
          if (seasonToDelete.seasonId === 'legacy') {
            return Boolean(a.seasonId)
          }
          return a.seasonId !== seasonToDelete.seasonId
        })
      )
      if (selectedSeasonId === seasonToDelete.seasonId) {
        setSelectedSeasonId('all')
      }
      setSeasonToDelete(null)
      setSuccessMessage(
        result.message ||
          `Deleted ${result.deletedCount} assignment(s) from ${seasonToDelete.label}`
      )
    } catch (err) {
      setError(err.message || 'Failed to delete season')
    } finally {
      setSaving(false)
    }
  }

  async function handleResetSeason() {
    setSaving(true)
    setError(null)
    setSuccessMessage(null)
    setUndoAction(null)
    try {
      const result = await resetSeason()
      await loadAssignments()
      setShowResetConfirm(false)
      setActiveTab('history')
      if (result.seasonId) {
        setSelectedSeasonId(result.seasonId)
        setUndoAction({
          seasonId: result.seasonId,
          label: 'Undo close season',
          expiresAt: Date.now() + 30_000,
        })
      }
      setSuccessMessage(
        result.message ||
          `Moved ${result.archivedCount} assignment(s) to History. Current totals are now zero.`
      )
    } catch (err) {
      setError(err.message || 'Failed to reset season')
    } finally {
      setSaving(false)
    }
  }

  async function handleArchiveSettled() {
    setSaving(true)
    setError(null)
    setSuccessMessage(null)
    setUndoAction(null)
    try {
      const result = await archiveSettled()
      await loadAssignments()
      setShowSettledConfirm(false)
      // Stay on the current tab — unsettled assignments are still open here.
      if (result.seasonId) {
        setSelectedSeasonId(result.seasonId)
        if ((result.archivedCount || 0) > 0) {
          setUndoAction({
            seasonId: result.seasonId,
            label: 'Undo archive',
            expiresAt: Date.now() + 30_000,
          })
        }
      }
      setSuccessMessage(
        result.message ||
          `Moved ${result.archivedCount} settled assignment(s) to History.`
      )
    } catch (err) {
      setError(err.message || 'Failed to archive settled assignments')
    } finally {
      setSaving(false)
    }
  }

  async function handleImport(data) {
    if (!Array.isArray(data) || data.length === 0) {
      setError('Import rejected: empty file would delete all your assignments')
      return
    }
    const historyCount = assignments.filter((a) => a.isArchived === true).length
    const warn =
      `Import ${data.length} record(s)?\n\n` +
      `This REPLACES your entire database for this account — current season AND History` +
      (historyCount > 0 ? ` (${historyCount} archived assignment(s)).` : '.') +
      `\n\nTip: use Export first. Export now includes History.`
    if (!window.confirm(warn)) {
      return
    }

    setSaving(true)
    setError(null)
    setSuccessMessage(null)
    try {
      const result = await importAssignments(data)
      const imported = Array.isArray(result)
        ? result
        : Array.isArray(result?.assignments)
          ? result.assignments
          : []
      setAssignments(imported)
      const skipped = result?.skipped?.length || 0
      setSuccessMessage(
        skipped > 0
          ? `Imported ${imported.length} assignment(s). Skipped ${skipped} invalid row(s).`
          : `Imported ${imported.length} assignment(s).`
      )
    } catch (err) {
      setError(err.message || 'Failed to import assignments')
    } finally {
      setSaving(false)
    }
  }

  function openAddForm() {
    setEditingAssignment(null)
    setShowForm(true)
  }

  function closeForm() {
    if (saving) return
    setShowForm(false)
    setEditingAssignment(null)
  }

  const currentProfitPreview = calcSummary(currentAssignments).totalExpectedProfit

  return (
    <div className="app-shell with-mobile-nav">
      <Header
        assignments={assignments}
        currentCount={currentAssignments.length}
        onImport={handleImport}
        disabled={loading || saving}
      />

      <main className="max-w-screen-2xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 overflow-x-hidden anim-fade">
        {error && (
          <ErrorBanner
            message={error}
            onRetry={loadAssignments}
            onDismiss={() => setError(null)}
          />
        )}

        {successMessage && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-emerald-800 dark:text-emerald-200 min-w-0 flex-1">
              {successMessage}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {undoAction?.seasonId && (
                <button
                  type="button"
                  onClick={handleUndoArchive}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  <Undo2 size={13} />
                  {undoAction.label || 'Undo'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage(null)
                  setUndoAction(null)
                }}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <LoadingState />
        ) : (
          <>
            <SummaryCards
              summary={summary}
              totalAssignments={summaryScope.length}
              scopeLabel={
                isHistoryTab
                  ? selectedSeason
                    ? `${selectedSeason.label} · closed ${selectedSeason.archivedAt ? new Date(selectedSeason.archivedAt).toLocaleDateString('en-GB') : ''}`
                    : selectedSeasonId === 'all'
                    ? `All history · ${historyAssignments.length} archived`
                    : `History · ${historyAssignments.length} archived`
                  : `Current season · ${currentAssignments.length} open`
              }
            />

            <TabNavigation
              activeTab={activeTab}
              onTabChange={(tab) => {
                setActiveTab(tab)
              }}
              counts={tabCounts}
            />

            {isHistoryTab && (
              <SeasonPicker
                seasons={seasonGroups}
                selectedSeasonId={selectedSeasonId || 'all'}
                onSelect={setSelectedSeasonId}
                onRestoreSeason={setSeasonToRestore}
                onDeleteSeason={setSeasonToDelete}
                deleting={saving}
              />
            )}

            <FilterBar
              filters={filters}
              setFilters={setFilters}
              sortConfig={sortConfig}
              setSortConfig={setSortConfig}
              resultCount={filteredAssignments.length}
            />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {isHistoryTab
                    ? selectedSeason
                      ? selectedSeason.label
                      : 'All Season History'
                    : 'Assignments'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {isHistoryTab
                    ? selectedSeason
                      ? `Viewing ${selectedSeason.label} · restore it to current, or delete a row / the whole season`
                      : 'Select a season card · undo icon restores it to current · trash deletes that season'
                    : `Manage your current season · ${settlement.settled.length} settled, ${settlement.blocked.length} still open`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/modules"
                  className="sm:hidden flex items-center gap-2 px-3 py-2.5 text-sm font-semibold rounded-xl bg-[var(--color-bg-elevated)] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                >
                  <Layers size={16} />
                  Modules
                </Link>
                <button
                  onClick={() => {
                    setDirectoryTab('clients')
                    setShowClientManager(true)
                  }}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-[var(--color-bg-elevated)] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Manage saved clients and module codes"
                >
                  <Contact size={16} />
                  <span className="hidden sm:inline">Clients & Modules</span>
                  <span className="sm:hidden">Lists</span>
                  <span className="min-w-[1.25rem] px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums bg-[var(--color-bg)] text-slate-500 dark:text-slate-400">
                    {clients.length + modules.length}
                  </span>
                </button>
                <button
                  onClick={() => setShowSubManager(true)}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-[var(--color-bg-elevated)] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-[color-mix(in_oklab,var(--color-ink)_4%,transparent)] dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  title="Manage your saved subcontractor names"
                >
                  <Users size={16} />
                  <span className="hidden sm:inline">Subcontractors</span>
                  <span className="sm:hidden">Subs</span>
                  <span className="min-w-[1.25rem] px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums bg-[var(--color-bg)] text-slate-500 dark:text-slate-400">
                    {subcontractors.length}
                  </span>
                </button>
                {isHistoryTab && selectedSeason && (
                  <button
                    onClick={() => setSeasonToRestore(selectedSeason)}
                    disabled={saving}
                    className="btn-primary disabled:opacity-50"
                    title="Bring this closed season back to the current dashboard. Nothing is deleted."
                  >
                    <Undo2 size={16} />
                    <span className="hidden sm:inline">Restore to current</span>
                    <span className="sm:hidden">Restore</span>
                  </button>
                )}
                {!isHistoryTab && (
                  <>
                    <button
                      onClick={() => setShowSettledConfirm(true)}
                      disabled={saving || settlement.settled.length === 0}
                      className="btn-primary !bg-[var(--color-signal)] !text-white dark:!text-zinc-950 disabled:opacity-50"
                      title="Move only completed + fully paid jobs to History. Unpaid/pending stay open."
                    >
                      <PackageCheck size={16} />
                      <span className="hidden sm:inline">Archive Settled</span>
                      <span className="sm:hidden">Settled</span>
                      <span className="min-w-[1.25rem] px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums bg-white/20">
                        {settlement.settled.length}
                      </span>
                    </button>
                    <button
                      onClick={() => setShowResetConfirm(true)}
                      disabled={saving || currentAssignments.length === 0}
                      className="btn-ghost disabled:opacity-50"
                      title="Move ALL current jobs to History (even unpaid) and start a fresh season. Restorable later."
                    >
                      <RotateCcw size={16} />
                      <span className="hidden sm:inline">Close Season / Reset</span>
                      <span className="sm:hidden">Reset</span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => openAddForm()}
                  disabled={saving}
                  className="btn-primary disabled:opacity-60"
                >
                  <Plus size={16} />
                  <span className="hidden sm:inline">Add Assignment</span>
                  <span className="sm:hidden">Add</span>
                </button>
              </div>
            </div>

            {!isHistoryTab && (
              <div className="hidden sm:block rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)]/80 dark:bg-slate-800/40 px-4 py-3 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <p>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Archive Settled:</span>{' '}
                  Only moves jobs that are Completed and fully paid (client + sub). Unpaid / pending stay in
                  the current season.
                </p>
                <p>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Close Season / Reset:</span>{' '}
                  Moves everything currently open to History — including pending and unpaid — then clears
                  current totals for a new season. Nothing is deleted; restore from History anytime.
                </p>
              </div>
            )}

            <AssignmentTable
              assignments={filteredAssignments}
              activeTab={activeTab}
              onEdit={handleEdit}
              onDelete={handleDeleteRequest}
              onTogglePayment={handleTogglePayment}
              onStatusChange={handleStatusChange}
              togglingId={togglingId}
            />

            <p className="text-center text-xs text-slate-400 dark:text-slate-600 pb-4">
              Current season expected profit: {formatCurrency(currentProfitPreview)}
              {historyAssignments.length > 0 &&
                ` · ${historyAssignments.length} in History`}
            </p>
          </>
        )}
      </main>

      <MobileBottomNav />

      {showForm && (
        <AssignmentForm
          key={editingAssignment?.id || 'new'}
          assignment={editingAssignment}
          onSave={handleSave}
          onClose={closeForm}
          saving={saving}
          clients={clients}
          onCreateClient={handleCreateClient}
          modules={modules}
          onCreateModule={handleCreateModule}
          groups={groups}
          onCreateGroup={handleCreateGroup}
          onUpdateGroup={handleUpdateGroup}
          subcontractors={subcontractors}
          onCreateSubcontractor={handleCreateSubcontractor}
          selfName={selfName}
        />
      )}

      {showClientManager && (
        <ClientManager
          clients={clients}
          modules={modules}
          initialTab={directoryTab}
          onCreateClient={handleCreateClient}
          onUpdateClient={handleUpdateClient}
          onDeleteClient={handleDeleteClient}
          onCreateModule={handleCreateModule}
          onUpdateModule={handleUpdateModule}
          onDeleteModule={handleDeleteModule}
          onClose={() => setShowClientManager(false)}
        />
      )}

      {showSubManager && (
        <SubcontractorManager
          subcontractors={subcontractors}
          selfName={selfName}
          onCreate={handleCreateSubcontractor}
          onUpdate={handleUpdateSubcontractor}
          onDelete={handleDeleteSubcontractor}
          onClose={() => setShowSubManager(false)}
        />
      )}

      {deleteId && (
        <ConfirmDialog
          title="Delete Assignment"
          message="Are you sure you want to permanently delete this one assignment? This cannot be undone."
          confirmLabel="Delete Record"
          confirmVariant="danger"
          onConfirm={handleDeleteConfirm}
          onCancel={() => !saving && setDeleteId(null)}
          loading={saving}
        />
      )}

      {seasonToDelete && (
        <ConfirmDialog
          title={`Delete ${seasonToDelete.label}?`}
          message={`This will permanently delete all ${seasonToDelete.count} assignment(s) in ${seasonToDelete.label}. This cannot be undone.`}
          confirmLabel="Delete Season"
          confirmVariant="danger"
          onConfirm={handleDeleteSeasonConfirm}
          onCancel={() => !saving && setSeasonToDelete(null)}
          loading={saving}
        />
      )}

      {showSettledConfirm && (
        <ConfirmDialog
          title="Archive Settled Assignments"
          message={
            <>
              <span className="block">
                Safe cleanup: only the {settlement.settled.length} assignment(s) that are
                Completed and fully paid (client and subcontractor) go to History
                as a new season. The other{' '}
                {settlement.blocked.length} unpaid / unfinished assignment(s) stay
                in the current season.
              </span>
              {settlement.blocked.length > 0 && (
                <span className="block mt-2 text-left text-xs text-slate-400 dark:text-slate-500">
                  Held back:{' '}
                  {Object.entries(settlement.blockerCounts)
                    .map(([key, count]) => `${count} ${BLOCKER_LABELS[key] || key}`)
                    .join(' · ')}
                </span>
              )}
            </>
          }
          confirmLabel="Archive Settled"
          confirmVariant="primary"
          onConfirm={handleArchiveSettled}
          onCancel={() => !saving && setShowSettledConfirm(false)}
          loading={saving}
        />
      )}

      {seasonToRestore && (
        <ConfirmDialog
          title={`Restore ${seasonToRestore.label}?`}
          message={
            <>
              <span className="block">
                All {seasonToRestore.count} assignment(s) in {seasonToRestore.label}{' '}
                come back to the current season exactly as they are now — Pending,
                Completed, Paid, Unpaid, prices, and notes. Nothing is deleted or
                recalculated.
              </span>
              <span className="block mt-2">
                {currentAssignments.length > 0
                  ? `You already have ${currentAssignments.length} assignment(s) in the current season. Those stay. The restored ones join them.`
                  : 'The current season is empty, so the dashboard will look like this season was never closed.'}
              </span>
            </>
          }
          confirmLabel="Restore to current"
          confirmVariant="primary"
          onConfirm={handleRestoreSeasonConfirm}
          onCancel={() => !saving && setSeasonToRestore(null)}
          loading={saving}
        />
      )}

      {showResetConfirm && (
        <ConfirmDialog
          title="Close Season & Reset Totals"
          message={`This closes the whole current season: all ${currentAssignments.length} assignment(s) move to History — including pending and unpaid — and current totals go to zero so you can start fresh. Nothing is deleted. Use Restore on that History season if you closed it by mistake. Continue?`}
          confirmLabel="Close Season"
          confirmVariant="primary"
          onConfirm={handleResetSeason}
          onCancel={() => !saving && setShowResetConfirm(false)}
          loading={saving}
        />
      )}
    </div>
  )
}
