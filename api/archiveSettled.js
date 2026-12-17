import { randomUUID } from 'crypto'
import { withAuth } from './_lib/authMiddleware.js'
import { getAssignmentsCollection } from './_lib/mongodb.js'
import { isSettledAssignment } from './_lib/settlement.js'

const OPEN_STATUSES = new Set(['Pending', 'In Progress'])

function currentSeasonFilter(userId) {
  return {
    userId,
    $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
  }
}

/**
 * Archive helpers for the current season (same Hobby function, two modes):
 *   mode: 'settled' (default) — Completed + fully paid only
 *   mode: 'active'            — Pending / In Progress only (keeps Completed open)
 *
 * Both create a new History season and never delete rows.
 */
async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const mode = (req.body?.mode || req.query?.mode || 'settled').toString().toLowerCase()
    if (mode !== 'settled' && mode !== 'active') {
      return res.status(400).json({ error: 'mode must be "settled" or "active"' })
    }

    const collection = await getAssignmentsCollection()
    const current = await collection.find(currentSeasonFilter(req.user.uid)).toArray()

    const toArchive =
      mode === 'active'
        ? current.filter((a) => OPEN_STATUSES.has(a.assignmentStatus))
        : current.filter(isSettledAssignment)

    const remainingCount = current.length - toArchive.length
    const archivedIds = toArchive.map((a) => a.id)

    if (archivedIds.length === 0) {
      return res.status(200).json({
        success: true,
        mode,
        archivedCount: 0,
        remainingCount,
        seasonId: null,
        archivedAt: null,
        message:
          mode === 'active'
            ? 'No Pending / In Progress assignments to move. Completed jobs stay on the board.'
            : 'No settled assignments to archive. An assignment must be Completed, paid by the client, priced, and settled with the subcontractor.',
      })
    }

    const now = new Date().toISOString()
    const seasonId = randomUUID()

    const result = await collection.updateMany(
      { userId: req.user.uid, id: { $in: archivedIds } },
      {
        $set: {
          isArchived: true,
          archivedAt: now,
          seasonId,
          updatedAt: now,
        },
      }
    )

    return res.status(200).json({
      success: true,
      mode,
      archivedCount: result.modifiedCount,
      remainingCount,
      seasonId,
      archivedAt: now,
      message:
        mode === 'active'
          ? `Moved ${result.modifiedCount} open assignment(s) to History. ${
              remainingCount > 0
                ? `${remainingCount} Completed job(s) stay in the current season.`
                : 'The Active board is clear.'
            }`
          : `Moved ${result.modifiedCount} settled assignment(s) to History.${
              remainingCount > 0
                ? ` ${remainingCount} assignment(s) stay open in the current season.`
                : ' The current season is now empty.'
            }`,
    })
  } catch (error) {
    console.error('archiveSettled error:', error)
    return res.status(500).json({ error: 'Failed to archive assignments' })
  }
}

export default withAuth(handler)
