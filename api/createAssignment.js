import { randomUUID } from 'crypto'
import { withAuth } from './_lib/authMiddleware.js'
import { getAssignmentsCollection, sanitizeAssignment } from './_lib/mongodb.js'

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = req.body

    if (!body?.clientName?.trim()) {
      return res.status(400).json({ error: 'Client name is required' })
    }
    if (!body?.moduleCode?.trim()) {
      return res.status(400).json({ error: 'Module code is required' })
    }
    if (!body?.assignmentNumber?.trim()) {
      return res.status(400).json({ error: 'Assignment number is required' })
    }
    if (!body?.dueDate) {
      return res.status(400).json({ error: 'Due date is required' })
    }

    const now = new Date().toISOString()
    // Self-assigned ("ME"): owner keeps full profit, owes no payout — force the
    // subcontractor side to a settled, zero-cost state so it can never block
    // archiving or distort the "you owe subs" totals.
    const isSelf = Boolean(body.subcontractorIsSelf)
    const record = {
      id: body.id || randomUUID(),
      userId: req.user.uid,
      dateReceived: body.dateReceived || '',
      clientName: body.clientName.trim(),
      moduleCode: body.moduleCode.trim(),
      assignmentNumber: body.assignmentNumber.trim(),
      dueDate: body.dueDate,
      clientPrice: parseFloat(body.clientPrice) || 0,
      clientAdvance: parseFloat(body.clientAdvance) || 0,
      clientPaidStatus: Boolean(body.clientPaidStatus),
      subcontractorIsSelf: isSelf,
      subcontractorName: isSelf ? (body.subcontractorName || '').trim() : (body.subcontractorName || ''),
      subcontractorPrice: isSelf ? 0 : parseFloat(body.subcontractorPrice) || 0,
      subcontractorPaidStatus: isSelf ? true : Boolean(body.subcontractorPaidStatus),
      subcontractorPaidAt: (() => {
        if (isSelf) return body.subcontractorPaidAt || now
        if (!body.subcontractorPaidStatus) return null
        if (!body.subcontractorPaidAt) return now
        const parsed = new Date(body.subcontractorPaidAt)
        return isNaN(parsed) ? now : parsed.toISOString()
      })(),
      assignmentStatus: body.assignmentStatus || 'Pending',
      notes: body.notes || '',
      isArchived: false,
      archivedAt: null,
      seasonId: null,
      createdAt: body.createdAt || now,
      updatedAt: now,
    }

    const collection = await getAssignmentsCollection()
    await collection.insertOne(record)

    return res.status(201).json(sanitizeAssignment(record))
  } catch (error) {
    console.error('createAssignment error:', error)
    return res.status(500).json({ error: 'Failed to create assignment' })
  }
}

export default withAuth(handler)
