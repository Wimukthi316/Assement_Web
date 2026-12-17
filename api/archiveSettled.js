import { randomUUID } from 'crypto'
import { withAuth } from './_lib/authMiddleware.js'
import { getAssignmentsCollection } from './_lib/mongodb.js'
import { isSettledAssignment } from './_lib/settlement.js'

function currentSeasonFilter(userId) {
  return {
    userId,
    $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
  }
}

/**
 * Archive settled assignments in the current season:
 * Completed + fully paid only. Creates a History season; never deletes rows.
 */
async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const collection = await getAssignmentsCollection()
    const current = await collection.find(currentSeasonFilter(req.user.uid)).toArray()

    const toArchive = current.filter(isSettledAssignment)
    const remainingCount = current.length - toArchive.length
    const archivedIds = toArchive.map((a) => a.id)

    if (archivedIds.length === 0) {
      return res.status(200).json({
        success: true,
        mode: 'settled',
        archivedCount: 0,
        remainingCount,
        seasonId: null,
        archivedAt: null,
        message:
          'No settled assignments to archive. An assignment must be Completed, paid by the client, priced, and settled with the subcontractor.',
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
      mode: 'settled',
      archivedCount: result.modifiedCount,
      remainingCount,
      seasonId,
      archivedAt: now,
      message: `Moved ${result.modifiedCount} settled assignment(s) to History.${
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
