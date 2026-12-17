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
const client = new MongoClient(env.MONGODB_URI)
await client.connect()
const admin = client.db().admin()
const dbs = await admin.listDatabases()
console.log(
  'DATABASES',
  dbs.databases.map((d) => ({ name: d.name, sizeMB: (d.sizeOnDisk / 1e6).toFixed(2) }))
)

for (const name of dbs.databases.map((d) => d.name)) {
  if (['admin', 'local', 'config'].includes(name)) continue
  const cols = await client.db(name).listCollections().toArray()
  for (const c of cols) {
    if (!/assign/i.test(c.name) && c.name !== 'assignments') continue
    const count = await client.db(name).collection(c.name).countDocuments()
    const open = await client.db(name).collection(c.name).countDocuments({
      $or: [{ isArchived: { $ne: true } }, { isArchived: { $exists: false } }],
    })
    console.log(`DB ${name}.${c.name}: total=${count} openish=${open}`)
  }
}

await client.close()
