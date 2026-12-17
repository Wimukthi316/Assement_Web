import { getAssignmentsCollection } from './mongodb.js'

const LEGACY_FILTER = {
  $or: [
    { userId: { $exists: false } },
    { userId: null },
    { userId: '' },
  ],
}

export async function migrateLegacyRecordsToUser(userId) {
  const collection = await getAssignmentsCollection()

  const legacyCount = await collection.countDocuments(LEGACY_FILTER)
  if (legacyCount === 0) {
    return { migrated: 0, message: 'No legacy records found' }
  }

  const targetUid = process.env.LEGACY_MIGRATION_TARGET_UID

  // Hard requirement: never let a random signed-in user claim orphans.
  if (!targetUid) {
    return {
      migrated: 0,
      legacyCount,
      message:
        'LEGACY_MIGRATION_TARGET_UID must be set before legacy records can be claimed',
    }
  }

  if (targetUid !== userId) {
    return {
      migrated: 0,
      legacyCount,
      message: 'Legacy migration is restricted to the designated account owner',
    }
  }

  const result = await collection.updateMany(LEGACY_FILTER, {
    $set: { userId },
  })

  return {
    migrated: result.modifiedCount,
    legacyCount,
    message: `Migrated ${result.modifiedCount} legacy record(s) to user ${userId}`,
  }
}

export async function autoMigrateLegacyIfConfigured(userId) {
  if (process.env.AUTO_MIGRATE_LEGACY !== 'true') {
    return { migrated: 0 }
  }
  if (!process.env.LEGACY_MIGRATION_TARGET_UID) {
    console.warn(
      'AUTO_MIGRATE_LEGACY is true but LEGACY_MIGRATION_TARGET_UID is unset — skipping auto-migrate'
    )
    return { migrated: 0 }
  }

  return migrateLegacyRecordsToUser(userId)
}
