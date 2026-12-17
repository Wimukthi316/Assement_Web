import { withAuth } from './_lib/authMiddleware.js'
import { getAssignmentsCollection, sanitizeAssignment } from './_lib/mongodb.js'
import { pickAllowedUpdates, sanitizeUpdates } from './_lib/assignmentRecord.js'

async function handler(req, res) {
  if (req.method !== 'PUT' && req.method !== 'PATCH') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = req.body || {}

    if (!body?.id) {
      return res.status(400).json({ error: 'Assignment ID is required' })
    }

    const id = body.id
    const picked = pickAllowedUpdates(body)
    if (Object.keys(picked).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' })
    }

    const updates = sanitizeUpdates(picked)
    // Season/archive flags are owned by season APIs only — never clobber via edit/pay.
    delete updates.isArchived
    delete updates.archivedAt
    delete updates.seasonId
    delete updates.userId
    delete updates.id
    delete updates.createdAt

    const collection = await getAssignmentsCollection()

    // If only advance was sent, clamp against existing price when needed.
    if (updates.clientAdvance !== undefined && updates.clientPrice === undefined) {
      const existing = await collection.findOne(
        { id, userId: req.user.uid },
        { projection: { clientPrice: 1 } }
      )
      if (!existing) {
        return res.status(404).json({ error: 'Assignment not found' })
      }
      const price = parseFloat(existing.clientPrice) || 0
      if (updates.clientAdvance > price) updates.clientAdvance = price
    }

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
