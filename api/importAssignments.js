import { withAuth } from './_lib/authMiddleware.js'
import {
  getAssignmentsCollection,
  sanitizeAssignment,
  ensureAssignmentIndexes,
} from './_lib/mongodb.js'
import {
  buildAssignmentRecord,
  validateRequiredAssignmentFields,
} from './_lib/assignmentRecord.js'

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { assignments } = req.body || {}

    if (!Array.isArray(assignments)) {
      return res.status(400).json({ error: 'Expected an array of assignments' })
    }

    // Never allow an empty payload to wipe the account.
    if (assignments.length === 0) {
      return res.status(400).json({
        error: 'Import rejected: empty file would delete all your assignments',
      })
    }

    const now = new Date().toISOString()
    const seenIds = new Set()
    const records = []
    const skipped = []

    for (let i = 0; i < assignments.length; i++) {
      const item = assignments[i] || {}
      const keepId = Boolean(item.id) && !seenIds.has(String(item.id))
      const record = buildAssignmentRecord(item, {
        userId: req.user.uid,
        now,
        mode: 'import',
        keepId,
      })
      // Always persist an explicit boolean so "$ne: true" archive filters stay correct.
      record.isArchived = record.isArchived === true
      if (!record.isArchived) {
        record.archivedAt = null
        record.seasonId = null
      }
      seenIds.add(record.id)

      const err = validateRequiredAssignmentFields(record)
      if (err) {
        skipped.push({ index: i, id: item.id || null, error: err })
        continue
      }
      records.push(record)
    }

    if (records.length === 0) {
      return res.status(400).json({
        error: 'No valid assignments to import — existing data was left unchanged',
        skipped,
      })
    }

    await ensureAssignmentIndexes()
    const collection = await getAssignmentsCollection()
    const existing = await collection.find({ userId: req.user.uid }).toArray()

    try {
      // Full replace for this account — prevents same-id ghosts beside History rows.
      await collection.deleteMany({ userId: req.user.uid })
      await collection.insertMany(records, { ordered: true })
    } catch (writeError) {
      console.error('importAssignments write failed, restoring backup:', writeError)
      try {
        await collection.deleteMany({ userId: req.user.uid })
        if (existing.length > 0) {
          await collection.insertMany(existing, { ordered: true })
        }
      } catch (restoreError) {
        console.error('importAssignments restore failed:', restoreError)
        return res.status(500).json({
          error:
            'Import failed and automatic restore also failed. Contact support with your backup file.',
        })
      }
      return res.status(500).json({
        error: 'Import failed; your previous data was restored.',
      })
    }

    return res.status(200).json({
      assignments: records.map(sanitizeAssignment),
      imported: records.length,
      skipped,
    })
  } catch (error) {
    console.error('importAssignments error:', error)
    return res.status(500).json({ error: 'Failed to import assignments' })
  }
}

export default withAuth(handler)
