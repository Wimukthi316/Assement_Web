/**
 * Fix duplicate assignment rows that share the same business `id`.
 *
 * After Close Season archived the originals, a later import/insert created a
 * second Mongo document with the same `id` but without isArchived — those
 * ghosts show up again on Active.
 *
 * Strategy:
 *  - Pending / In Progress open rows that already have an archived twin → DELETE open ghost
 *  - Remaining Pending / In Progress open rows → archive into a new History season
 *  - Completed open rows are left alone (current board work)
 *  - Then drop any remaining same-id duplicates, keeping archived preferred
 *
 * Usage:
 *   node scripts/fix-active-dupes.js           # dry run
 *   node scripts/fix-active-dupes.js --apply   # write
 */
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { MongoClient } from 'mongodb'
import { randomUUID } from 'crypto'

function loadEnv() {
  const raw = readFileSync(resolve(process.cwd(), '.env'), 'utf8')
  const out = {}
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#') || !line.includes('=')) continue
    const i = line.indexOf('=')
    const key = line.slice(0, i).trim()
    let val = line.slice(i + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    out[key] = val
  }
  return out
}

const apply = process.argv.includes('--apply')
const env = loadEnv()
const client = new MongoClient(env.MONGODB_URI)
await client.connect()
const col = client.db('assigntrack').collection('assignments')
const uid = 'DT6z9XLO1UUyDprEeEDlAmYzqUC2'

const all = await col.find({ userId: uid }).toArray()
const byBizId = new Map()
for (const doc of all) {
  if (!byBizId.has(doc.id)) byBizId.set(doc.id, [])
  byBizId.get(doc.id).push(doc)
}

const openGhostsToDelete = []
const openActiveToArchive = []

for (const doc of all) {
  const isOpen = doc.isArchived !== true
  if (!isOpen) continue
  if (doc.assignmentStatus === 'Completed') continue

  const twins = byBizId.get(doc.id) || []
  const hasArchivedTwin = twins.some(
    (t) => t.isArchived === true && String(t._id) !== String(doc._id)
  )
  if (hasArchivedTwin) openGhostsToDelete.push(doc)
  else openActiveToArchive.push(doc)
}

console.log('OPEN_GHOSTS_TO_DELETE', openGhostsToDelete.length)
console.log(
  'GHOST_SAMPLE',
  openGhostsToDelete.slice(0, 8).map((d) => ({
    id: d.id,
    client: d.clientName,
    status: d.assignmentStatus,
    isArchived: d.isArchived,
    mongoId: String(d._id),
  }))
)
console.log('OPEN_ACTIVE_TO_ARCHIVE', openActiveToArchive.length)
console.log(
  'ARCHIVE_SAMPLE',
  openActiveToArchive.map((d) => ({
    id: d.id,
    client: d.clientName,
    status: d.assignmentStatus,
  }))
)

if (!apply) {
  console.log('DRY_RUN — re-run with --apply to fix production data')
  await client.close()
  process.exit(0)
}

if (openGhostsToDelete.length) {
  const del = await col.deleteMany({
    _id: { $in: openGhostsToDelete.map((d) => d._id) },
  })
  console.log('DELETED_GHOSTS', del.deletedCount)
}

if (openActiveToArchive.length) {
  const now = new Date().toISOString()
  const seasonId = randomUUID()
  const upd = await col.updateMany(
    { _id: { $in: openActiveToArchive.map((d) => d._id) } },
    {
      $set: {
        isArchived: true,
        archivedAt: now,
        seasonId,
        updatedAt: now,
      },
    }
  )
  console.log('ARCHIVED_REMAINING_ACTIVE', upd.modifiedCount, 'seasonId', seasonId)
}

// Deduplicate any remaining same-id pairs: keep one archived (newest archivedAt),
// else keep newest updatedAt. Prefer keeping Completed open over archived twin.
const after = await col.find({ userId: uid }).toArray()
const groups = new Map()
for (const doc of after) {
  if (!groups.has(doc.id)) groups.set(doc.id, [])
  groups.get(doc.id).push(doc)
}

const extraDelete = []
for (const [, docs] of groups) {
  if (docs.length < 2) continue
  const openCompleted = docs.filter(
    (d) => d.isArchived !== true && d.assignmentStatus === 'Completed'
  )
  const archived = docs.filter((d) => d.isArchived === true)
  let keep
  if (openCompleted.length) {
    keep = openCompleted.sort((a, b) =>
      String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
    )[0]
  } else if (archived.length) {
    keep = archived.sort((a, b) =>
      String(b.archivedAt || b.updatedAt || '').localeCompare(
        String(a.archivedAt || a.updatedAt || '')
      )
    )[0]
  } else {
    keep = docs.sort((a, b) =>
      String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
    )[0]
  }
  for (const d of docs) {
    if (String(d._id) !== String(keep._id)) extraDelete.push(d._id)
  }
}

if (extraDelete.length) {
  const del2 = await col.deleteMany({ _id: { $in: extraDelete } })
  console.log('DELETED_EXTRA_ID_DUPES', del2.deletedCount)
}

const openAfter = await col.countDocuments({
  userId: uid,
  $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
})
const archivedAfter = await col.countDocuments({
  userId: uid,
  isArchived: true,
})
const idDupesAfter = await col
  .aggregate([
    { $match: { userId: uid } },
    { $group: { _id: '$id', c: { $sum: 1 } } },
    { $match: { c: { $gt: 1 } } },
  ])
  .toArray()

console.log('OPEN_AFTER', openAfter)
console.log('ARCHIVED_AFTER', archivedAfter)
console.log('SAME_ID_DUPES_AFTER', idDupesAfter.length)

await client.close()
