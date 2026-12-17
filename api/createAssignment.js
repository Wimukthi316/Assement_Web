import { withAuth } from './_lib/authMiddleware.js'
import { getAssignmentsCollection, sanitizeAssignment } from './_lib/mongodb.js'
import {
  buildAssignmentRecord,
  validateRequiredAssignmentFields,
} from './_lib/assignmentRecord.js'

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = req.body || {}
    const now = new Date().toISOString()
    // Always server-generate id — never trust client-supplied ids on create.
    const record = buildAssignmentRecord(body, {
      userId: req.user.uid,
      now,
      mode: 'create',
      keepId: false,
    })

    const validationError = validateRequiredAssignmentFields(record)
    if (validationError) {
      return res.status(400).json({ error: validationError })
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
