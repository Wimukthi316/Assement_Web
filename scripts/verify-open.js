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
const redacted = uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@')
console.log('URI', redacted.slice(0, 100))

const client = new MongoClient(uri)
await client.connect()
const col = client.db('assigntrack').collection('assignments')
const uid = 'DT6z9XLO1UUyDprEeEDlAmYzqUC2'
const open = await col.countDocuments({
  userId: uid,
  $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
})
const archived = await col.countDocuments({ userId: uid, isArchived: true })
const byStatus = await col
  .aggregate([
    {
      $match: {
        userId: uid,
        $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
      },
    },
    { $group: { _id: '$assignmentStatus', n: { $sum: 1 } } },
  ])
  .toArray()
console.log({ open, archived, byStatus })
await client.close()
