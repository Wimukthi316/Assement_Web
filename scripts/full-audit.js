/**
 * Strict A–Z data integrity audit for AssignTrack Mongo.
 * Read-only. Exit 1 if any CRITICAL/HIGH findings.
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

const findings = []
function find(sev, code, msg, detail = null) {
  findings.push({ sev, code, msg, detail })
}

const env = loadEnv()
if (!env.MONGODB_URI) {
  console.error('NO MONGODB_URI')
  process.exit(2)
}

const client = new MongoClient(env.MONGODB_URI)
await client.connect()
const db = client.db('assigntrack')
const assignments = db.collection('assignments')
const all = await assignments.find({}).toArray()

console.log('=== ASSIGNTRACK DATA AUDIT ===')
console.log('total_docs', all.length)

const byUser = new Map()
for (const a of all) {
  const uid = a.userId || '(missing)'
  if (!byUser.has(uid)) byUser.set(uid, [])
  byUser.get(uid).push(a)
}

for (const [uid, docs] of byUser) {
  const open = docs.filter((d) => d.isArchived !== true)
  const archived = docs.filter((d) => d.isArchived === true)
  console.log(`\nUSER ${uid}`)
  console.log(
    `  total=${docs.length} open=${open.length} archived=${archived.length}`
  )

  // Missing userId
  if (uid === '(missing)' || uid === null || uid === '') {
    find('CRITICAL', 'NO_USERID', `${docs.length} assignment(s) missing userId`)
  }

  // Same business id duplicates
  const byId = new Map()
  for (const d of docs) {
    if (!byId.has(d.id)) byId.set(d.id, [])
    byId.get(d.id).push(d)
  }
  const idDupes = [...byId.entries()].filter(([, v]) => v.length > 1)
  if (idDupes.length) {
    find(
      'CRITICAL',
      'DUP_ID',
      `user ${uid}: ${idDupes.length} business id(s) with multiple Mongo docs`,
      idDupes.slice(0, 5).map(([id, v]) => ({
        id,
        count: v.length,
        flags: v.map((x) => x.isArchived),
      }))
    )
  }

  // isArchived missing / non-boolean
  const missingArchiveFlag = docs.filter(
    (d) => d.isArchived !== true && d.isArchived !== false
  )
  if (missingArchiveFlag.length) {
    find(
      'HIGH',
      'ARCHIVE_FLAG_MISSING',
      `user ${uid}: ${missingArchiveFlag.length} doc(s) without explicit boolean isArchived`,
      missingArchiveFlag.slice(0, 5).map((d) => ({
        id: d.id,
        client: d.clientName,
        isArchived: d.isArchived,
        status: d.assignmentStatus,
      }))
    )
  }

  // Archived without seasonId
  const archNoSeason = archived.filter((d) => !d.seasonId)
  if (archNoSeason.length) {
    find(
      'MED',
      'ARCHIVED_NO_SEASON',
      `user ${uid}: ${archNoSeason.length} archived without seasonId (legacy bucket)`,
      { count: archNoSeason.length }
    )
  }

  // Open but has seasonId/archivedAt (inconsistent)
  const openWithSeasonMeta = open.filter((d) => d.seasonId || d.archivedAt)
  if (openWithSeasonMeta.length) {
    find(
      'HIGH',
      'OPEN_HAS_SEASON_META',
      `user ${uid}: ${openWithSeasonMeta.length} open doc(s) still carry seasonId/archivedAt`,
      openWithSeasonMeta.slice(0, 5).map((d) => ({
        id: d.id,
        seasonId: d.seasonId,
        archivedAt: d.archivedAt,
        status: d.assignmentStatus,
      }))
    )
  }

  // Invalid status
  const badStatus = docs.filter(
    (d) => !['Pending', 'In Progress', 'Completed'].includes(d.assignmentStatus)
  )
  if (badStatus.length) {
    find(
      'HIGH',
      'BAD_STATUS',
      `user ${uid}: ${badStatus.length} invalid assignmentStatus`,
      badStatus.slice(0, 5).map((d) => ({ id: d.id, status: d.assignmentStatus }))
    )
  }

  // Required fields empty on open
  const missingRequired = open.filter(
    (d) =>
      !String(d.clientName || '').trim() ||
      !String(d.moduleCode || '').trim() ||
      !String(d.assignmentNumber || '').trim() ||
      !d.dueDate
  )
  if (missingRequired.length) {
    find(
      'MED',
      'MISSING_REQUIRED',
      `user ${uid}: ${missingRequired.length} open row(s) missing required fields`
    )
  }

  // Paid flags vs paidAt
  const subPaidNoAt = docs.filter(
    (d) =>
      d.subcontractorPaidStatus === true &&
      !d.subcontractorIsSelf &&
      !d.subcontractorPaidAt
  )
  if (subPaidNoAt.length) {
    find(
      'LOW',
      'SUB_PAID_NO_AT',
      `user ${uid}: ${subPaidNoAt.length} sub-paid without subcontractorPaidAt`
    )
  }

  // Negative money
  const negMoney = docs.filter(
    (d) =>
      (parseFloat(d.clientPrice) || 0) < 0 ||
      (parseFloat(d.clientAdvance) || 0) < 0 ||
      (parseFloat(d.subcontractorPrice) || 0) < 0
  )
  if (negMoney.length) {
    find('MED', 'NEG_MONEY', `user ${uid}: ${negMoney.length} negative money fields`)
  }

  // Advance > price
  const advanceOver = docs.filter(
    (d) => (parseFloat(d.clientAdvance) || 0) > (parseFloat(d.clientPrice) || 0)
  )
  if (advanceOver.length) {
    find(
      'MED',
      'ADVANCE_GT_PRICE',
      `user ${uid}: ${advanceOver.length} advance > clientPrice`
    )
  }

  // Fingerprint open+archived twins (different mongo _id, same logical key)
  const key = (d) =>
    [
      String(d.clientName || '')
        .trim()
        .toLowerCase(),
      String(d.moduleCode || '')
        .trim()
        .toLowerCase(),
      String(d.assignmentNumber || '')
        .trim()
        .toLowerCase(),
      d.dueDate || '',
    ].join('|')
  const byKey = new Map()
  for (const d of docs) {
    const k = key(d)
    if (!byKey.has(k)) byKey.set(k, { open: [], archived: [] })
    ;(d.isArchived === true ? byKey.get(k).archived : byKey.get(k).open).push(d)
  }
  const twins = [...byKey.entries()].filter(
    ([, v]) => v.open.length && v.archived.length
  )
  if (twins.length) {
    find(
      'CRITICAL',
      'OPEN_ARCHIVED_TWIN',
      `user ${uid}: ${twins.length} fingerprint(s) exist both open AND archived`,
      twins.slice(0, 8).map(([k, v]) => ({
        key: k,
        openIds: v.open.map((x) => x.id),
        archivedIds: v.archived.map((x) => x.id),
        openStatus: v.open.map((x) => x.assignmentStatus),
      }))
    )
  }

  // Open Pending/In Progress that look "stale" (>90d overdue) — informational
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const staleOpen = open.filter((d) => {
    if (d.assignmentStatus === 'Completed') return false
    if (!d.dueDate) return false
    const due = new Date(d.dueDate)
    due.setHours(0, 0, 0, 0)
    const days = Math.round((due - now) / 86400000)
    return days < -90
  })
  if (staleOpen.length) {
    find(
      'INFO',
      'STALE_OPEN',
      `user ${uid}: ${staleOpen.length} non-completed open job(s) overdue >90 days`
    )
  }
}

// Indexes
const indexes = await assignments.indexes()
console.log('\nINDEXES', indexes.map((i) => i.name))
const hasUserIdUnique = indexes.some(
  (i) => i.unique && i.key && i.key.userId === 1 && i.key.id === 1
)
if (!hasUserIdUnique) {
  find(
    'CRITICAL',
    'NO_UNIQUE_INDEX',
    'Missing unique index on { userId: 1, id: 1 } — duplicates can return'
  )
}

// Address books
for (const name of ['clients', 'modules', 'subcontractors']) {
  const n = await db.collection(name).countDocuments()
  console.log(`collection ${name}: ${n}`)
}

await client.close()

const order = { CRITICAL: 0, HIGH: 1, MED: 2, LOW: 3, INFO: 4 }
findings.sort((a, b) => order[a.sev] - order[b.sev])

console.log('\n=== FINDINGS ===')
if (!findings.length) console.log('NONE — data looks clean')
for (const f of findings) {
  console.log(`[${f.sev}] ${f.code}: ${f.msg}`)
  if (f.detail) console.log('  ', JSON.stringify(f.detail))
}

const bad = findings.filter((f) => f.sev === 'CRITICAL' || f.sev === 'HIGH')
console.log(
  `\nSUMMARY critical=${findings.filter((f) => f.sev === 'CRITICAL').length} high=${findings.filter((f) => f.sev === 'HIGH').length} med=${findings.filter((f) => f.sev === 'MED').length} low=${findings.filter((f) => f.sev === 'LOW').length} info=${findings.filter((f) => f.sev === 'INFO').length}`
)
process.exit(bad.length ? 1 : 0)
