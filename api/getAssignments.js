import { withAuth } from './_lib/authMiddleware.js'
import {
  getAssignmentsCollection,
  sanitizeAssignment,
  ensureAssignmentIndexes,
} from './_lib/mongodb.js'
import { autoMigrateLegacyIfConfigured } from './_lib/migrateLegacy.js'

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    await ensureAssignmentIndexes()
    await autoMigrateLegacyIfConfigured(req.user.uid)

    const collection = await getAssignmentsCollection()
    const assignments = await collection
      .find({ userId: req.user.uid })
      .sort({ createdAt: -1 })
      .toArray()

    // Safety net: if same business id exists twice (legacy ghosts), keep one.
    // Prefer an archived copy when the other is a non-Completed open duplicate.
    const byId = new Map()
    for (const doc of assignments) {
      const prev = byId.get(doc.id)
      if (!prev) {
        byId.set(doc.id, doc)
        continue
      }
      const prevArchived = prev.isArchived === true
      const docArchived = doc.isArchived === true
      const prevOpenCompleted =
        !prevArchived && prev.assignmentStatus === 'Completed'
      const docOpenCompleted =
        !docArchived && doc.assignmentStatus === 'Completed'

      if (prevOpenCompleted && !docOpenCompleted) continue
      if (docOpenCompleted && !prevOpenCompleted) {
        byId.set(doc.id, doc)
        continue
      }
      if (docArchived && !prevArchived) {
        byId.set(doc.id, doc)
        continue
      }
      if (prevArchived && !docArchived) continue
      const prevStamp = prev.updatedAt || prev.createdAt || ''
      const docStamp = doc.updatedAt || doc.createdAt || ''
      if (String(docStamp) > String(prevStamp)) byId.set(doc.id, doc)
    }

    return res.status(200).json([...byId.values()].map(sanitizeAssignment))
  } catch (error) {
    console.error('getAssignments error:', error)
    return res.status(500).json({ error: 'Failed to fetch assignments' })
  }
}

export default withAuth(handler)
