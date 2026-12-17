/**
 * Set explicit boolean isArchived on every assignment missing the field.
 * - has seasonId or archivedAt → true
 * - else → false
 *
 * Usage: node scripts/normalize-archive-flags.js [--apply]
 */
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

const apply = process.argv.includes('--apply')
const client = new MongoClient(loadEnv().MONGODB_URI)
await client.connect()
const col = client.db('assigntrack').collection('assignments')

const missing = await col.find({ isArchived: { $exists: false } }).toArray()
console.log('MISSING_COUNT', missing.length)

let toTrue = 0
let toFalse = 0
for (const d of missing) {
  const archived = Boolean(d.seasonId || d.archivedAt)
  if (archived) toTrue++
  else toFalse++
  console.log({
    id: d.id,
    client: d.clientName,
    setTo: archived,
    seasonId: d.seasonId || null,
  })
  if (apply) {
    await col.updateOne(
      { _id: d._id },
      {
        $set: {
          isArchived: archived,
          ...(archived
            ? {}
            : { archivedAt: null, seasonId: null }),
        },
      }
    )
  }
}

console.log({ toTrue, toFalse, apply })
if (!apply) console.log('DRY_RUN — pass --apply to write')
await client.close()
