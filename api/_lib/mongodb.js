import { MongoClient } from 'mongodb'

const options = {}
let clientPromise = null

function getUri() {
  return process.env.MONGODB_URI
}

function getClientPromise() {
  const uri = getUri()
  if (!uri) {
    return null
  }

  if (clientPromise) {
    return clientPromise
  }

  if (process.env.NODE_ENV === 'development') {
    if (!global._mongoClientPromise) {
      const client = new MongoClient(uri, options)
      global._mongoClientPromise = client.connect()
    }
    clientPromise = global._mongoClientPromise
  } else {
    const client = new MongoClient(uri, options)
    clientPromise = client.connect()
  }

  return clientPromise
}

export function isMongoConfigured() {
  return Boolean(getUri())
}

export async function getAssignmentsCollection() {
  const promise = getClientPromise()
  if (!promise) {
    throw new Error('MONGODB_NOT_CONFIGURED')
  }

  const client = await promise
  return client.db('assigntrack').collection('assignments')
}

export async function getSubcontractorsCollection() {
  const promise = getClientPromise()
  if (!promise) {
    throw new Error('MONGODB_NOT_CONFIGURED')
  }

  const client = await promise
  return client.db('assigntrack').collection('subcontractors')
}

export async function getClientsCollection() {
  const promise = getClientPromise()
  if (!promise) {
    throw new Error('MONGODB_NOT_CONFIGURED')
  }

  const client = await promise
  return client.db('assigntrack').collection('clients')
}

export async function getModulesCollection() {
  const promise = getClientPromise()
  if (!promise) {
    throw new Error('MONGODB_NOT_CONFIGURED')
  }

  const client = await promise
  return client.db('assigntrack').collection('modules')
}

export async function getGroupsCollection() {
  const promise = getClientPromise()
  if (!promise) {
    throw new Error('MONGODB_NOT_CONFIGURED')
  }

  const client = await promise
  return client.db('assigntrack').collection('groups')
}

export function sanitizeAssignment(doc) {
  if (!doc) return null
  const { _id, ...rest } = doc
  return rest
}

let indexesEnsured = false

/** Best-effort indexes (safe to call on every cold start). */
export async function ensureAssignmentIndexes() {
  if (indexesEnsured) return
  try {
    const assignments = await getAssignmentsCollection()
    await Promise.all([
      assignments.createIndex({ userId: 1, id: 1 }, { unique: true }),
      assignments.createIndex({ userId: 1, isArchived: 1, seasonId: 1 }),
      assignments.createIndex({ userId: 1, createdAt: -1 }),
    ])

    const [subs, clients, modules, groups] = await Promise.all([
      getSubcontractorsCollection(),
      getClientsCollection(),
      getModulesCollection(),
      getGroupsCollection(),
    ])
    await Promise.all([
      subs.createIndex({ userId: 1, name: 1 }),
      clients.createIndex({ userId: 1, name: 1 }),
      modules.createIndex({ userId: 1, name: 1 }),
      groups.createIndex({ userId: 1, name: 1 }),
    ])
    indexesEnsured = true
  } catch (error) {
    // Don't block requests if index creation races or lacks privileges.
    console.warn('ensureAssignmentIndexes:', error.message)
  }
}
