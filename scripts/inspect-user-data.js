import { readFileSync } from 'fs'
import { resolve } from 'path'
import { MongoClient } from 'mongodb'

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

const env = loadEnv()
const uri = env.MONGODB_URI
if (!uri) {
  console.error('NO_URI')
  process.exit(1)
}

const client = new MongoClient(uri)
await client.connect()
const col = client.db('assigntrack').collection('assignments')

const byUser = await col
  .aggregate([
    {
      $group: {
        _id: '$userId',
        total: { $sum: 1 },
        archived: {
          $sum: { $cond: [{ $eq: ['$isArchived', true] }, 1, 0] },
        },
        open: {
          $sum: { $cond: [{ $ne: ['$isArchived', true] }, 1, 0] },
        },
      },
    },
    { $sort: { total: -1 } },
    { $limit: 10 },
  ])
  .toArray()

console.log('USERS', JSON.stringify(byUser, null, 2))

const primary = byUser[0]?._id
if (!primary) {
  await client.close()
  process.exit(0)
}

const open = await col
  .find({
    userId: primary,
    $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
  })
  .project({
    id: 1,
    clientName: 1,
    moduleCode: 1,
    dueDate: 1,
    assignmentStatus: 1,
    clientPaidStatus: 1,
    subcontractorPaidStatus: 1,
    isArchived: 1,
    seasonId: 1,
    archivedAt: 1,
    updatedAt: 1,
  })
  .sort({ dueDate: 1 })
  .toArray()

const byStatus = {}
for (const a of open) {
  byStatus[a.assignmentStatus || '?'] = (byStatus[a.assignmentStatus || '?'] || 0) + 1
}

console.log('PRIMARY_UID', primary)
console.log('OPEN_COUNT', open.length)
console.log('OPEN_BY_STATUS', byStatus)
console.log(
  'OPEN_SAMPLE',
  JSON.stringify(
    open.slice(0, 20).map((a) => ({
      client: a.clientName,
      module: a.moduleCode,
      due: a.dueDate,
      status: a.assignmentStatus,
      clientPaid: a.clientPaidStatus,
      subPaid: a.subcontractorPaidStatus,
      isArchived: a.isArchived,
      seasonId: a.seasonId,
      archivedAt: a.archivedAt,
      updatedAt: a.updatedAt,
    })),
    null,
    2
  )
)

// Look for duplicate fingerprints: same client+module+assignmentNumber+dueDate
// where one is archived and one is open
const all = await col
  .find({ userId: primary })
  .project({
    id: 1,
    clientName: 1,
    moduleCode: 1,
    assignmentNumber: 1,
    dueDate: 1,
    isArchived: 1,
    seasonId: 1,
    assignmentStatus: 1,
  })
  .toArray()

const map = new Map()
for (const a of all) {
  const key = [
    (a.clientName || '').trim().toLowerCase(),
    (a.moduleCode || '').trim().toLowerCase(),
    (a.assignmentNumber || '').trim().toLowerCase(),
    a.dueDate || '',
  ].join('|')
  if (!map.has(key)) map.set(key, { open: [], archived: [] })
  const bucket = a.isArchived === true ? 'archived' : 'open'
  map.get(key)[bucket].push(a)
}

const dupes = [...map.entries()]
  .filter(([, v]) => v.open.length && v.archived.length)
  .slice(0, 30)

console.log('DUPLICATE_OPEN_AND_ARCHIVED', dupes.length)
console.log(
  'DUPE_SAMPLE',
  JSON.stringify(
    dupes.slice(0, 10).map(([key, v]) => ({
      key,
      openIds: v.open.map((x) => x.id),
      archivedIds: v.archived.map((x) => x.id),
      openStatus: v.open.map((x) => x.assignmentStatus),
    })),
    null,
    2
  )
)

await client.close()
