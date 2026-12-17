import { randomUUID } from 'crypto'

export const ASSIGNMENT_STATUSES = ['Pending', 'In Progress', 'Completed']

/** Fields clients may update via PUT/PATCH (season/archive only via season APIs). */
export const ALLOWED_UPDATE_FIELDS = new Set([
  'dateReceived',
  'clientName',
  'moduleCode',
  'assignmentNumber',
  'dueDate',
  'clientPrice',
  'clientAdvance',
  'clientPaidStatus',
  'subcontractorIsSelf',
  'subcontractorName',
  'subcontractorPrice',
  'subcontractorPaidStatus',
  'subcontractorPaidAt',
  'assignmentStatus',
  'notes',
  'isGroupAssignment',
  'groupId',
  'groupMembers',
  'updatedAt',
])

function normalizeGroupMembers(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const out = []
  for (const raw of value) {
    const name = String(raw || '').trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out.slice(0, 40)
}

export function clampMoney(value) {
  const n = parseFloat(value)
  if (isNaN(n) || n < 0) return 0
  return n
}

export function normalizeStatus(value, fallback = 'Pending') {
  const s = (value || '').toString().trim()
  return ASSIGNMENT_STATUSES.includes(s) ? s : fallback
}

export function normalizePaidAt(value, { required = false, now = new Date().toISOString() } = {}) {
  if (value === null || value === undefined || value === '') {
    return required ? now : null
  }
  const parsed = new Date(value)
  if (isNaN(parsed)) return required ? now : null
  return parsed.toISOString()
}

export function pickAllowedUpdates(body = {}) {
  const updates = {}
  for (const key of ALLOWED_UPDATE_FIELDS) {
    if (body[key] !== undefined) updates[key] = body[key]
  }
  return updates
}

/**
 * Build a sanitized assignment document for create/import.
 * @param {object} body
 * @param {{ userId: string, now?: string, mode?: 'create'|'import', keepId?: boolean }} opts
 */
export function buildAssignmentRecord(body, { userId, now = new Date().toISOString(), mode = 'create', keepId = false }) {
  const isSelf = Boolean(body.subcontractorIsSelf)
  const clientPaidStatus = Boolean(body.clientPaidStatus)
  let subcontractorPaidStatus = isSelf ? true : Boolean(body.subcontractorPaidStatus)
  let subcontractorPrice = isSelf ? 0 : clampMoney(body.subcontractorPrice)
  let subcontractorName = isSelf
    ? (body.subcontractorName || '').toString().trim()
    : (body.subcontractorName || '').toString()

  let subcontractorPaidAt = null
  if (subcontractorPaidStatus) {
    subcontractorPaidAt = normalizePaidAt(body.subcontractorPaidAt, { required: true, now })
  }

  const isGroupAssignment = Boolean(body.isGroupAssignment)
  const groupMembers = isGroupAssignment ? normalizeGroupMembers(body.groupMembers) : []
  const groupId = isGroupAssignment
    ? (body.groupId || '').toString().trim()
    : ''

  const record = {
    id: keepId && body.id ? String(body.id) : randomUUID(),
    userId,
    dateReceived: body.dateReceived || '',
    clientName: (body.clientName || '').toString().trim(),
    moduleCode: (body.moduleCode || '').toString().trim(),
    assignmentNumber: (body.assignmentNumber || '').toString().trim(),
    dueDate: body.dueDate || '',
    clientPrice: clampMoney(body.clientPrice),
    clientAdvance: clampMoney(body.clientAdvance),
    clientPaidStatus,
    subcontractorIsSelf: isSelf,
    subcontractorName,
    subcontractorPrice,
    subcontractorPaidStatus,
    subcontractorPaidAt,
    assignmentStatus: normalizeStatus(body.assignmentStatus),
    notes: (body.notes || '').toString().slice(0, 5000),
    isGroupAssignment,
    groupId,
    groupMembers,
    createdAt: body.createdAt || now,
    updatedAt: now,
  }

  if (mode === 'import') {
    // Infer archive from season metadata when older exports omitted isArchived.
    const hasSeasonMeta = Boolean(body.archivedAt || body.seasonId)
    record.isArchived =
      body.isArchived === true ||
      body.isArchived === 'Yes' ||
      body.isArchived === 'yes' ||
      (body.isArchived == null && hasSeasonMeta)
    record.archivedAt = record.isArchived ? body.archivedAt || null : null
    record.seasonId = record.isArchived ? body.seasonId || null : null
  } else {
    record.isArchived = false
    record.archivedAt = null
    record.seasonId = null
  }

  // Advance cannot exceed price
  if (record.clientAdvance > record.clientPrice) {
    record.clientAdvance = record.clientPrice
  }

  return record
}

export function validateRequiredAssignmentFields(record) {
  if (!record.clientName?.trim()) return 'Client name is required'
  if (!record.moduleCode?.trim()) return 'Module code is required'
  if (!record.assignmentNumber?.trim()) return 'Assignment number is required'
  if (!record.dueDate) return 'Due date is required'
  return null
}

/**
 * Apply allowlisted updates onto a mutable updates object (already picked).
 */
export function sanitizeUpdates(updates, { now = new Date().toISOString() } = {}) {
  const out = { ...updates, updatedAt: now }

  if (out.clientPrice !== undefined) out.clientPrice = clampMoney(out.clientPrice)
  if (out.clientAdvance !== undefined) out.clientAdvance = clampMoney(out.clientAdvance)
  if (out.subcontractorPrice !== undefined) out.subcontractorPrice = clampMoney(out.subcontractorPrice)

  if (out.clientPaidStatus !== undefined) out.clientPaidStatus = Boolean(out.clientPaidStatus)

  if (out.assignmentStatus !== undefined) {
    out.assignmentStatus = normalizeStatus(out.assignmentStatus, out.assignmentStatus)
    if (!ASSIGNMENT_STATUSES.includes(out.assignmentStatus)) {
      delete out.assignmentStatus
    }
  }

  if (out.clientName !== undefined) out.clientName = String(out.clientName).trim()
  if (out.moduleCode !== undefined) out.moduleCode = String(out.moduleCode).trim()
  if (out.assignmentNumber !== undefined) out.assignmentNumber = String(out.assignmentNumber).trim()
  if (out.subcontractorName !== undefined) out.subcontractorName = String(out.subcontractorName)
  if (out.notes !== undefined) out.notes = String(out.notes).slice(0, 5000)
  if (out.isGroupAssignment !== undefined) out.isGroupAssignment = Boolean(out.isGroupAssignment)
  if (out.groupId !== undefined) out.groupId = String(out.groupId || '').trim()
  if (out.groupMembers !== undefined) out.groupMembers = normalizeGroupMembers(out.groupMembers)
  if (out.isGroupAssignment === false) {
    out.groupId = ''
    out.groupMembers = []
  }
  if (out.dateReceived !== undefined) out.dateReceived = out.dateReceived || ''
  if (out.dueDate !== undefined) out.dueDate = out.dueDate || ''

  if (out.subcontractorPaidStatus !== undefined) {
    out.subcontractorPaidStatus = Boolean(out.subcontractorPaidStatus)
    if (!out.subcontractorPaidStatus) {
      out.subcontractorPaidAt = null
    } else if (out.subcontractorPaidAt === undefined) {
      out.subcontractorPaidAt = now
    }
  }

  if (out.subcontractorPaidAt !== undefined && out.subcontractorPaidAt !== null) {
    out.subcontractorPaidAt = normalizePaidAt(out.subcontractorPaidAt, {
      required: out.subcontractorPaidStatus === true,
      now,
    })
  }
  // Paid without a usable timestamp → stamp now (never leave paid+null).
  if (out.subcontractorPaidStatus === true && !out.subcontractorPaidAt) {
    out.subcontractorPaidAt = now
  }

  if (out.subcontractorIsSelf !== undefined) {
    out.subcontractorIsSelf = Boolean(out.subcontractorIsSelf)
    if (out.subcontractorIsSelf) {
      out.subcontractorPrice = 0
      out.subcontractorPaidStatus = true
      out.subcontractorPaidAt = out.subcontractorPaidAt || now
    }
  }

  if (
    out.clientAdvance !== undefined &&
    out.clientPrice !== undefined &&
    out.clientAdvance > out.clientPrice
  ) {
    out.clientAdvance = out.clientPrice
  }

  return out
}
