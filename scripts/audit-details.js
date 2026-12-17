import { readFileSync } from 'fs'
import { resolve } from 'path'
import { MongoClient } from 'mongodb'

function loadEnv() {
  const raw = readFileSync(resolve(process.cwd(), '.env'), 'utf8')
  const out = {}
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#') || !line.includes('=')) continue
    const i = line.indexOf('=')
    let val = line.slice(i + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    )
      val = val.slice(1, -1)
    out[line.slice(0, i).trim()] = val
  }
  return out
}

const client = new MongoClient(loadEnv().MONGODB_URI)
await client.connect()
const col = client.db('assigntrack').collection('assignments')
const indexes = await col.indexes()
console.log('INDEX_DETAIL', JSON.stringify(indexes, null, 2))

const uid = 'DT6z9XLO1UUyDprEeEDlAmYzqUC2'
const open = await col
  .find({
    userId: uid,
    $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
  })
  .project({
    id: 1,
    clientName: 1,
    moduleCode: 1,
    assignmentNumber: 1,
    dueDate: 1,
    isArchived: 1,
    assignmentStatus: 1,
  })
  .toArray()

console.log(
  'OPEN_REQUIRED_CHECK',
  open.map((d) => ({
    client: d.clientName,
    module: d.moduleCode,
    num: d.assignmentNumber,
    numEmpty: !String(d.assignmentNumber || '').trim(),
    due: d.dueDate,
    isArchived: d.isArchived,
    status: d.assignmentStatus,
  }))
)

const missingFlag = await col
  .find({
    userId: uid,
    isArchived: { $exists: false },
  })
  .project({ id: 1, clientName: 1, assignmentStatus: 1, seasonId: 1 })
  .toArray()
console.log('MISSING_ISARCHIVED_FIELD', missingFlag)

await client.close()
