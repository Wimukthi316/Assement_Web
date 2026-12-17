import {
  isSettledAssignment,
  getSettlementBlockers,
  getSettlementStats,
  getSubcontractorSettlement,
  BLOCKER_LABELS,
} from '../../shared/settlement.js'

// Settlement rules live in shared/settlement.js so API + UI stay in sync
// without the Vite client importing through the /api proxy path.
export {
  isSettledAssignment,
  getSettlementBlockers,
  getSettlementStats,
  getSubcontractorSettlement,
  BLOCKER_LABELS,
}

// --- ID Generation ---
export function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

// --- Date Helpers ---
export function isOverdue(dueDate, status) {
  if (!dueDate || status === 'Completed') return false
  return new Date(dueDate) < new Date(new Date().toDateString())
}

export function isDueToday(dueDate) {
  if (!dueDate) return false
  const today = new Date().toDateString()
  return new Date(dueDate).toDateString() === today
}

export function daysUntilDue(dueDate) {
  if (!dueDate) return null
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const due = new Date(dueDate)
  due.setHours(0, 0, 0, 0)
  return Math.round((due - now) / (1000 * 60 * 60 * 24))
}

export function isDueWithinDays(dueDate, maxDays, status) {
  if (!dueDate || status === 'Completed') return false
  const days = daysUntilDue(dueDate)
  return days !== null && days <= maxDays
}

export function isUrgentWarning(dueDate, status) {
  return isDueWithinDays(dueDate, 2, status)
}

export function formatDate(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d)) return '—'
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Local YYYY-MM-DD for <input type="date"> */
export function toDateInputValue(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (isNaN(d)) return ''
  const tz = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - tz).toISOString().slice(0, 10)
}

/** Local HH:mm for <input type="time"> */
export function toTimeInputValue(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (isNaN(d)) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Combine local date + time inputs into an ISO timestamp. */
export function combineLocalDateTime(dateStr, timeStr) {
  if (!dateStr) return null
  const time = timeStr && /^\d{2}:\d{2}/.test(timeStr) ? timeStr.slice(0, 5) : '12:00'
  const d = new Date(`${dateStr}T${time}:00`)
  return isNaN(d) ? null : d.toISOString()
}

// --- Currency Helpers ---
export function formatCurrency(value, { optional = false } = {}) {
  const num = parseFloat(value)
  if (optional && (value === '' || value === null || value === undefined || isNaN(num) || num === 0)) {
    return '—'
  }
  // Replace NBSP / narrow NBSP so long amounts can wrap on narrow screens
  return new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    minimumFractionDigits: 2,
  })
    .format(num || 0)
    .replace(/[\u00a0\u202f]/g, ' ')
}

// --- Calculation Helpers ---
export function calcProfit(clientPrice, subcontractorPrice) {
  return (parseFloat(clientPrice) || 0) - (parseFloat(subcontractorPrice) || 0)
}

export function calcClientOwes(clientPrice, clientAdvance, clientPaidStatus) {
  if (clientPaidStatus) return 0
  const price = parseFloat(clientPrice) || 0
  const advance = parseFloat(clientAdvance) || 0
  return Math.max(0, price - advance)
}

/**
 * Money rollup for one billing client (clientName match, deduped by id).
 * Group membership alone does not count toward billed/owed.
 */
export function getClientBalanceSheet(assignments = [], clientName = '') {
  const key = (clientName || '').trim().toLowerCase()
  const seen = new Set()
  const rows = []
  for (const a of assignments) {
    if (!key || (a.clientName || '').trim().toLowerCase() !== key) continue
    if (!a?.id || seen.has(a.id)) continue
    seen.add(a.id)
    rows.push(a)
  }

  let billed = 0
  let advances = 0
  let collected = 0
  let remaining = 0
  let expectedProfit = 0
  let unpaidJobs = 0

  for (const a of rows) {
    const price = parseFloat(a.clientPrice) || 0
    const adv = Math.min(parseFloat(a.clientAdvance) || 0, price)
    const isSelf = getSubcontractorSettlement(a) === 'self'
    const owes = calcClientOwes(a.clientPrice, a.clientAdvance, a.clientPaidStatus)

    billed += price
    advances += adv
    remaining += owes
    expectedProfit += calcProfit(a.clientPrice, isSelf ? 0 : a.subcontractorPrice)

    if (a.clientPaidStatus) collected += price
    else collected += adv

    if (owes > 0) unpaidJobs += 1
  }

  return {
    jobs: rows.length,
    billed,
    advances,
    collected,
    remaining,
    expectedProfit,
    unpaidJobs,
    assignments: rows,
  }
}

/** Open-season jobs where a subcontractor is still unpaid (excludes ME/self). */
export function getUnpaidSubJobs(assignments = []) {
  return getCurrentAssignments(assignments)
    .filter((a) => getSubcontractorSettlement(a) === 'unpaid')
    .sort((a, b) => {
      const nameCmp = String(a.subcontractorName || '').localeCompare(
        String(b.subcontractorName || ''),
        undefined,
        { sensitivity: 'base' }
      )
      if (nameCmp !== 0) return nameCmp
      return new Date(a.dueDate || 0) - new Date(b.dueDate || 0)
    })
}

/** Group unpaid sub jobs by subcontractor name for payout queue UI. */
export function getSubPayoutQueue(assignments = []) {
  const map = new Map()
  for (const a of getUnpaidSubJobs(assignments)) {
    const name = (a.subcontractorName || '').trim() || 'Unnamed'
    const key = name.toLowerCase()
    if (!map.has(key)) {
      map.set(key, { name, totalOwed: 0, jobs: [] })
    }
    const row = map.get(key)
    row.totalOwed += parseFloat(a.subcontractorPrice) || 0
    row.jobs.push(a)
  }
  return [...map.values()].sort((a, b) => b.totalOwed - a.totalOwed)
}

export function calcSummary(assignments) {
  return assignments.reduce(
    (acc, a) => {
      const isSelf = getSubcontractorSettlement(a) === 'self'
      const subPrice = isSelf ? 0 : a.subcontractorPrice
      const profit = calcProfit(a.clientPrice, subPrice)
      acc.totalExpectedProfit += profit
      if (a.clientPaidStatus) acc.totalRealizedProfit += profit
      if (!a.clientPaidStatus) {
        acc.pendingClientPayments += calcClientOwes(a.clientPrice, a.clientAdvance, a.clientPaidStatus)
      }
      if (getSubcontractorSettlement(a) === 'unpaid') {
        acc.pendingSubPayments += parseFloat(a.subcontractorPrice) || 0
      }
      return acc
    },
    {
      totalExpectedProfit: 0,
      totalRealizedProfit: 0,
      pendingClientPayments: 0,
      pendingSubPayments: 0,
    }
  )
}

// --- Analytics ---
/**
 * Which calendar date an assignment "belongs to" for range filtering.
 * Prefers the date the work was received, then due date, then created time.
 */
export function analyticsDate(a, basis = 'dateReceived') {
  const raw =
    basis === 'dueDate'
      ? a?.dueDate || a?.dateReceived || a?.createdAt
      : a?.dateReceived || a?.createdAt || a?.dueDate
  if (!raw) return null
  const d = new Date(raw)
  return isNaN(d) ? null : d
}

function withinRange(date, from, to) {
  if (!date) return false
  if (from && date < from) return false
  if (to && date > to) return false
  return true
}

/**
 * Build a full analytics snapshot for a date range.
 *
 * @param assignments full list (current + archived)
 * @param opts { from: 'YYYY-MM-DD'|null, to: 'YYYY-MM-DD'|null, basis }
 * @returns totals, status breakdown, and a per-subcontractor payout table.
 */
export function getAnalytics(assignments = [], { from = null, to = null, basis = 'dateReceived' } = {}) {
  const fromDate = from ? new Date(`${from}T00:00:00`) : null
  const toDate = to ? new Date(`${to}T23:59:59.999`) : null

  const inRange = assignments.filter((a) => withinRange(analyticsDate(a, basis), fromDate, toDate))

  const totals = {
    count: inRange.length,
    expectedProfit: 0,
    realizedProfit: 0,
    clientRevenue: 0,
    clientCollected: 0,
    clientPending: 0,
    paidToSubs: 0,
    owedToSubs: 0,
    selfCount: 0,
    selfProfit: 0,
    selfRealizedProfit: 0,
    completed: 0,
    inProgress: 0,
    pending: 0,
  }

  const subMap = new Map()

  for (const a of inRange) {
    const clientPrice = parseFloat(a.clientPrice) || 0
    const subPrice = parseFloat(a.subcontractorPrice) || 0
    const isSelf = getSubcontractorSettlement(a) === 'self'
    const profit = calcProfit(clientPrice, isSelf ? 0 : subPrice)

    totals.expectedProfit += profit
    totals.clientRevenue += clientPrice
    if (a.clientPaidStatus) {
      totals.realizedProfit += profit
      totals.clientCollected += clientPrice
    } else {
      totals.clientPending += calcClientOwes(clientPrice, a.clientAdvance, a.clientPaidStatus)
    }

    if (a.assignmentStatus === 'Completed') totals.completed += 1
    else if (a.assignmentStatus === 'In Progress') totals.inProgress += 1
    else totals.pending += 1

    if (isSelf) {
      totals.selfCount += 1
      totals.selfProfit += profit
      if (a.clientPaidStatus) totals.selfRealizedProfit += profit
      continue
    }

    if (a.subcontractorPaidStatus) totals.paidToSubs += subPrice
    else totals.owedToSubs += subPrice

    const name = (a.subcontractorName || '').trim() || 'Unnamed'
    const key = name.toLowerCase()
    if (!subMap.has(key)) {
      subMap.set(key, {
        name,
        count: 0,
        totalPriced: 0,
        paid: 0,
        owed: 0,
        profitGenerated: 0,
      })
    }
    const row = subMap.get(key)
    row.count += 1
    row.totalPriced += subPrice
    if (a.subcontractorPaidStatus) row.paid += subPrice
    else row.owed += subPrice
    row.profitGenerated += profit
  }

  const perSubcontractor = [...subMap.values()].sort(
    (a, b) => b.paid + b.owed - (a.paid + a.owed)
  )

  const selfWork = {
    count: totals.selfCount,
    profitGenerated: totals.selfProfit,
    realizedProfit: totals.selfRealizedProfit,
  }

  return { totals, perSubcontractor, selfWork, inRange }
}

export function isArchivedAssignment(a) {
  return a?.isArchived === true
}

export function getCurrentAssignments(assignments) {
  return assignments.filter((a) => !isArchivedAssignment(a))
}

export function getHistoryAssignments(assignments) {
  return assignments.filter((a) => isArchivedAssignment(a))
}

/**
 * Group archived assignments into closed seasons.
 * Season 1 = earliest closed, Season 2 = next, etc.
 * Returns newest-first for the UI picker.
 */
export function getSeasonGroups(historyAssignments) {
  const map = new Map()

  for (const a of historyAssignments) {
    const id = a.seasonId || 'legacy'
    if (!map.has(id)) {
      map.set(id, {
        seasonId: id,
        archivedAt: a.archivedAt || a.updatedAt || null,
        assignments: [],
      })
    }
    const group = map.get(id)
    group.assignments.push(a)
    const stamp = a.archivedAt || a.updatedAt
    if (stamp && (!group.archivedAt || stamp > group.archivedAt)) {
      group.archivedAt = stamp
    }
  }

  const chronological = [...map.values()].sort(
    (a, b) => new Date(a.archivedAt || 0) - new Date(b.archivedAt || 0)
  )

  chronological.forEach((group, index) => {
    group.seasonNumber = index + 1
    group.label =
      group.seasonId === 'legacy' ? 'Legacy / Unlabeled' : `Season ${index + 1}`
    group.count = group.assignments.length
    group.summary = calcSummary(group.assignments)
  })

  // Newest closed seasons first in the picker
  return chronological.slice().reverse()
}

export function formatSeasonClosedDate(archivedAt) {
  if (!archivedAt) return 'Unknown date'
  return new Date(archivedAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// --- Tab Counts ---
export function getTabCounts(assignments) {
  const current = getCurrentAssignments(assignments)
  const history = getHistoryAssignments(assignments)

  return {
    active: current.filter(
      (a) => a.assignmentStatus === 'Pending' || a.assignmentStatus === 'In Progress'
    ).length,
    urgent: current.filter(
      (a) => a.assignmentStatus !== 'Completed' && isDueWithinDays(a.dueDate, 3, a.assignmentStatus)
    ).length,
    completed: current.filter((a) => a.assignmentStatus === 'Completed').length,
    history: history.length,
  }
}

// --- Export Helpers ---
export function exportJSON(assignments) {
  const json = JSON.stringify(assignments, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `assignments-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function exportCSV(assignments) {
  const headers = [
    'ID', 'Date Received', 'Client Name', 'Module Code', 'Assignment No.', 'Due Date',
    'Client Price', 'Client Advance', 'Client Paid', 'Subcontractor Name', 'Sub Is Self',
    'Sub Price', 'Sub Paid', 'Sub Paid At', 'Status', 'Profit', 'Notes',
    'Is Archived', 'Archived At', 'Season ID',
  ]
  const rows = assignments.map((a) => {
    const isSelf = a.subcontractorIsSelf === true || getSubcontractorSettlement(a) === 'self'
    const profit = calcProfit(a.clientPrice, isSelf ? 0 : a.subcontractorPrice)
    return [
      a.id,
      a.dateReceived,
      `"${(a.clientName || '').replace(/"/g, '""')}"`,
      a.moduleCode,
      `"${(a.assignmentNumber || '').replace(/"/g, '""')}"`,
      a.dueDate,
      a.clientPrice ?? 0,
      a.clientAdvance ?? 0,
      a.clientPaidStatus ? 'Yes' : 'No',
      `"${(a.subcontractorName || '').replace(/"/g, '""')}"`,
      a.subcontractorIsSelf ? 'Yes' : 'No',
      isSelf ? 0 : (a.subcontractorPrice ?? 0),
      a.subcontractorPaidStatus ? 'Yes' : 'No',
      a.subcontractorPaidAt || '',
      a.assignmentStatus,
      profit.toFixed(2),
      `"${(a.notes || '').replace(/"/g, '""')}"`,
      a.isArchived ? 'Yes' : 'No',
      a.archivedAt || '',
      a.seasonId || '',
    ]
  })
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `assignments-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// --- Filter & Sort ---
export function applyFilters(assignments, filters, sortConfig, activeTab = 'active', selectedSeasonId = null) {
  let result = [...assignments]

  if (activeTab === 'history') {
    result = result.filter((a) => isArchivedAssignment(a))
    if (selectedSeasonId && selectedSeasonId !== 'all') {
      if (selectedSeasonId === 'legacy') {
        result = result.filter((a) => !a.seasonId)
      } else {
        result = result.filter((a) => a.seasonId === selectedSeasonId)
      }
    }
  } else {
    result = result.filter((a) => !isArchivedAssignment(a))

    if (activeTab === 'active') {
      result = result.filter(
        (a) => a.assignmentStatus === 'Pending' || a.assignmentStatus === 'In Progress'
      )
    } else if (activeTab === 'urgent') {
      result = result.filter(
        (a) =>
          a.assignmentStatus !== 'Completed' &&
          isDueWithinDays(a.dueDate, 3, a.assignmentStatus)
      )
    } else if (activeTab === 'completed') {
      result = result.filter((a) => a.assignmentStatus === 'Completed')
    }
  }

  if (filters.status !== 'all') {
    result = result.filter((a) => a.assignmentStatus === filters.status)
  }

  if (filters.payment === 'clientUnpaid') {
    result = result.filter((a) => !a.clientPaidStatus)
  } else if (filters.payment === 'subUnpaid') {
    result = result.filter((a) => getSubcontractorSettlement(a) === 'unpaid')
  } else if (filters.payment === 'anyUnpaid') {
    result = result.filter(
      (a) =>
        !a.clientPaidStatus || getSubcontractorSettlement(a) === 'unpaid'
    )
  }

  if (filters.assignment === 'unassigned') {
    result = result.filter(
      (a) => a.subcontractorIsSelf !== true && !(a.subcontractorName || '').trim()
    )
  } else if (filters.assignment === 'group') {
    result = result.filter((a) => a.isGroupAssignment === true)
  } else if (filters.assignment === 'solo') {
    result = result.filter((a) => a.isGroupAssignment !== true)
  } else if (filters.assignment === 'self') {
    result = result.filter((a) => a.subcontractorIsSelf === true)
  }

  if (filters.date === 'overdue') {
    result = result.filter((a) => isOverdue(a.dueDate, a.assignmentStatus))
  } else if (filters.date === 'upcoming') {
    result = result.filter(
      (a) => !isOverdue(a.dueDate, a.assignmentStatus) && a.assignmentStatus !== 'Completed'
    )
  }

  if (filters.search) {
    const q = filters.search.toLowerCase()
    result = result.filter((a) => {
      const members = Array.isArray(a.groupMembers)
        ? a.groupMembers.join(' ').toLowerCase()
        : ''
      return (
        (a.clientName || '').toLowerCase().includes(q) ||
        (a.moduleCode || '').toLowerCase().includes(q) ||
        (a.assignmentNumber || '').toLowerCase().includes(q) ||
        (a.subcontractorName || '').toLowerCase().includes(q) ||
        (a.notes || '').toLowerCase().includes(q) ||
        (a.groupId || '').toLowerCase().includes(q) ||
        members.includes(q)
      )
    })
  }

  result.sort((a, b) => {
    let aVal, bVal
    switch (sortConfig.key) {
      case 'dueDate':
        aVal = new Date(a.dueDate || 0)
        bVal = new Date(b.dueDate || 0)
        break
      case 'dateReceived':
        aVal = new Date(a.dateReceived || 0)
        bVal = new Date(b.dateReceived || 0)
        break
      case 'profit':
        aVal = calcProfit(a.clientPrice, a.subcontractorPrice)
        bVal = calcProfit(b.clientPrice, b.subcontractorPrice)
        break
      case 'clientPrice':
        aVal = parseFloat(a.clientPrice) || 0
        bVal = parseFloat(b.clientPrice) || 0
        break
      case 'archivedAt':
        aVal = new Date(a.archivedAt || 0)
        bVal = new Date(b.archivedAt || 0)
        break
      default:
        aVal = new Date(a.dateReceived || 0)
        bVal = new Date(b.dateReceived || 0)
    }
    if (aVal < bVal) return sortConfig.dir === 'asc' ? -1 : 1
    if (aVal > bVal) return sortConfig.dir === 'asc' ? 1 : -1
    return 0
  })

  return result
}

function applyScopeAndKind(assignments, { scope = 'current', kind = 'all' } = {}) {
  let pool = Array.isArray(assignments) ? assignments : []
  if (scope === 'current') {
    pool = pool.filter((a) => !isArchivedAssignment(a))
  } else if (scope === 'history') {
    pool = pool.filter((a) => isArchivedAssignment(a))
  }
  if (kind === 'group') {
    pool = pool.filter((a) => a.isGroupAssignment === true)
  } else if (kind === 'individual' || kind === 'solo') {
    pool = pool.filter((a) => a.isGroupAssignment !== true)
  }
  return pool
}

/**
 * Cluster assignments by module code → clients.
 * Returns modules sorted by assignment count (desc), each with unique clients.
 * kind: 'all' | 'group' | 'individual'
 */
export function getModuleClusters(assignments, { scope = 'current', kind = 'all' } = {}) {
  const pool = applyScopeAndKind(assignments, { scope, kind })

  const moduleMap = new Map()

  for (const a of pool) {
    const code = (a.moduleCode || '').trim()
    if (!code) continue
    const key = code.toLowerCase()
    if (!moduleMap.has(key)) {
      moduleMap.set(key, {
        moduleCode: code,
        assignmentCount: 0,
        clients: new Map(),
        assignments: [],
      })
    }
    const mod = moduleMap.get(key)
    // Prefer the casing that appears most recently / first non-empty
    if (!mod.moduleCode && code) mod.moduleCode = code
    mod.assignmentCount += 1
    mod.assignments.push(a)

    const clientName = (a.clientName || '').trim() || '—'
    const clientKey = clientName.toLowerCase()
    if (!mod.clients.has(clientKey)) {
      mod.clients.set(clientKey, {
        clientName,
        assignmentCount: 0,
        assignments: [],
      })
    }
    const client = mod.clients.get(clientKey)
    client.assignmentCount += 1
    client.assignments.push(a)
  }

  return [...moduleMap.values()]
    .map((m) => ({
      moduleCode: m.moduleCode,
      assignmentCount: m.assignmentCount,
      clientCount: m.clients.size,
      clients: [...m.clients.values()].sort((a, b) =>
        a.clientName.localeCompare(b.clientName, undefined, { sensitivity: 'base' })
      ),
      assignments: m.assignments,
    }))
    .sort((a, b) => {
      if (b.assignmentCount !== a.assignmentCount) return b.assignmentCount - a.assignmentCount
      return a.moduleCode.localeCompare(b.moduleCode, undefined, { sensitivity: 'base' })
    })
}

/**
 * Cluster assignments by client → modules (inverse of module clusters).
 * Group members on a group assignment also count toward that client's modules.
 * kind: 'all' | 'group' | 'individual'
 */
export function getClientClusters(assignments, { scope = 'current', kind = 'all' } = {}) {
  const pool = applyScopeAndKind(assignments, { scope, kind })

  const clientMap = new Map()

  function touchClient(rawName) {
    const clientName = (rawName || '').trim() || '—'
    const key = clientName.toLowerCase()
    if (!clientMap.has(key)) {
      clientMap.set(key, {
        clientName,
        assignmentCount: 0,
        modules: new Map(),
        assignments: [],
      })
    }
    return clientMap.get(key)
  }

  function linkModule(client, a) {
    const code = (a.moduleCode || '').trim()
    if (!code) return
    const modKey = code.toLowerCase()
    if (!client.modules.has(modKey)) {
      client.modules.set(modKey, {
        moduleCode: code,
        assignmentCount: 0,
        assignments: [],
        groupIds: new Set(),
      })
    }
    const mod = client.modules.get(modKey)
    mod.assignmentCount += 1
    mod.assignments.push(a)
    if (a.groupId) mod.groupIds.add(String(a.groupId).trim())
  }

  for (const a of pool) {
    const names = new Set()
    const primary = (a.clientName || '').trim()
    if (primary) names.add(primary)
    if (a.isGroupAssignment && Array.isArray(a.groupMembers)) {
      for (const m of a.groupMembers) {
        const n = String(m || '').trim()
        if (n) names.add(n)
      }
    }
    if (names.size === 0) names.add('—')

    for (const name of names) {
      const client = touchClient(name)
      // Count the assignment once per client link
      client.assignmentCount += 1
      client.assignments.push(a)
      linkModule(client, a)
    }
  }

  return [...clientMap.values()]
    .map((c) => ({
      clientName: c.clientName,
      assignmentCount: c.assignmentCount,
      moduleCount: c.modules.size,
      modules: [...c.modules.values()]
        .map((m) => ({
          moduleCode: m.moduleCode,
          assignmentCount: m.assignmentCount,
          assignments: m.assignments,
          groupIds: [...m.groupIds].filter(Boolean).sort((a, b) =>
            a.localeCompare(b, undefined, { sensitivity: 'base' })
          ),
        }))
        .sort((a, b) => {
          if (b.assignmentCount !== a.assignmentCount) return b.assignmentCount - a.assignmentCount
          return a.moduleCode.localeCompare(b.moduleCode, undefined, { sensitivity: 'base' })
        }),
      assignments: c.assignments,
    }))
    .sort((a, b) => {
      if (b.assignmentCount !== a.assignmentCount) return b.assignmentCount - a.assignmentCount
      return a.clientName.localeCompare(b.clientName, undefined, { sensitivity: 'base' })
    })
}

/**
 * Cluster group assignments by Group ID → members + module + jobs.
 */
export function getGroupClusters(assignments, { scope = 'current' } = {}) {
  const pool = applyScopeAndKind(assignments, { scope, kind: 'group' })
  const groupMap = new Map()

  for (const a of pool) {
    const rawId = (a.groupId || '').trim()
    const key = rawId ? rawId.toLowerCase() : '__ungrouped__'
    const label = rawId || 'No Group ID'
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        groupId: label,
        hasId: Boolean(rawId),
        assignmentCount: 0,
        members: new Set(),
        modules: new Map(),
        assignments: [],
      })
    }
    const g = groupMap.get(key)
    g.assignmentCount += 1
    g.assignments.push(a)
    if (Array.isArray(a.groupMembers)) {
      for (const m of a.groupMembers) {
        const name = String(m || '').trim()
        if (name) g.members.add(name)
      }
    }
    const primary = (a.clientName || '').trim()
    if (primary) g.members.add(primary)
    const code = (a.moduleCode || '').trim()
    if (code) {
      const mk = code.toLowerCase()
      if (!g.modules.has(mk)) {
        g.modules.set(mk, { moduleCode: code, assignmentCount: 0 })
      }
      g.modules.get(mk).assignmentCount += 1
    }
  }

  return [...groupMap.values()]
    .map((g) => ({
      groupId: g.groupId,
      hasId: g.hasId,
      assignmentCount: g.assignmentCount,
      memberCount: g.members.size,
      members: [...g.members].sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: 'base' })
      ),
      moduleCount: g.modules.size,
      modules: [...g.modules.values()].sort((a, b) =>
        a.moduleCode.localeCompare(b.moduleCode, undefined, { sensitivity: 'base' })
      ),
      assignments: g.assignments,
    }))
    .sort((a, b) => {
      if (b.assignmentCount !== a.assignmentCount) return b.assignmentCount - a.assignmentCount
      return a.groupId.localeCompare(b.groupId, undefined, { sensitivity: 'base' })
    })
}
