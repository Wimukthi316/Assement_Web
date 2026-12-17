import { withAuth } from './_lib/authMiddleware.js'
import { getAssignmentsCollection, sanitizeAssignment } from './_lib/mongodb.js'

async function handler(req, res) {
  if (req.method !== 'PUT' && req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = req.body

    if (!body?.id) {
      return res.status(400).json({ error: 'Assignment ID is required' })
    }

    const { id, _id, userId: _ignoredUserId, ...updates } = body
    updates.updatedAt = new Date().toISOString()

    if (updates.clientPrice !== undefined) {
      updates.clientPrice = parseFloat(updates.clientPrice) || 0
    }
    if (updates.clientAdvance !== undefined) {
      updates.clientAdvance = parseFloat(updates.clientAdvance) || 0
    }
    if (updates.subcontractorPrice !== undefined) {
      updates.subcontractorPrice = parseFloat(updates.subcontractorPrice) || 0
    }
    if (updates.clientPaidStatus !== undefined) {
      updates.clientPaidStatus = Boolean(updates.clientPaidStatus)
    }
    if (updates.subcontractorPaidStatus !== undefined) {
      updates.subcontractorPaidStatus = Boolean(updates.subcontractorPaidStatus)
      // Keep paid-at in sync: set when marking paid, clear when unpaid.
      if (!updates.subcontractorPaidStatus) {
        updates.subcontractorPaidAt = null
      } else if (updates.subcontractorPaidAt === undefined) {
        updates.subcontractorPaidAt = new Date().toISOString()
      }
    }

    if (updates.subcontractorPaidAt !== undefined && updates.subcontractorPaidAt !== null) {
      const parsed = new Date(updates.subcontractorPaidAt)
      updates.subcontractorPaidAt = isNaN(parsed) ? null : parsed.toISOString()
    }

    // Self-assigned ("ME"): owner keeps full profit and owes no payout, so the
    // subcontractor side is always a settled, zero-cost state.
    if (updates.subcontractorIsSelf !== undefined) {
      updates.subcontractorIsSelf = Boolean(updates.subcontractorIsSelf)
      if (updates.subcontractorIsSelf) {
        updates.subcontractorPrice = 0
        updates.subcontractorPaidStatus = true
        updates.subcontractorPaidAt = updates.subcontractorPaidAt || new Date().toISOString()
      }
    }

    const collection = await getAssignmentsCollection()
    const result = await collection.findOneAndUpdate(
      { id, userId: req.user.uid },
      { $set: updates },
      { returnDocument: 'after' }
    )

    if (!result) {
      return res.status(404).json({ error: 'Assignment not found' })
    }

    return res.status(200).json(sanitizeAssignment(result))
  } catch (error) {
    console.error('updateAssignment error:', error)
    return res.status(500).json({ error: 'Failed to update assignment' })
  }
}

export default withAuth(handler)
