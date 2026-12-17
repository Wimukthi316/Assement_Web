import { randomUUID } from 'crypto'
import { withAuth } from './_lib/authMiddleware.js'
import { getClientsCollection, getAssignmentsCollection } from './_lib/mongodb.js'

function sanitize(doc) {
  if (!doc) return null
  const { _id, ...rest } = doc
  return rest
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function validateName(name) {
  const trimmed = (name || '').trim()
  if (!trimmed) return { error: 'Client name is required' }
  if (trimmed.length > 80) return { error: 'Name is too long (max 80 characters)' }
  return { name: trimmed }
}

/**
 * Client "address book" — same pattern as subcontractors, one Hobby function:
 *   GET    -> list saved clients (A→Z)
 *   POST   -> add { name } (case-insensitive de-dupe)
 *   PUT    -> rename { id, name } and sync matching assignment.clientName
 *   DELETE -> remove by ?id=
 */
async function handler(req, res) {
  const collection = await getClientsCollection()

  if (req.method === 'GET') {
    const list = await collection
      .find({ userId: req.user.uid })
      .sort({ name: 1 })
      .toArray()
    return res.status(200).json(list.map(sanitize))
  }

  if (req.method === 'POST') {
    const { name, error } = validateName(req.body?.name)
    if (error) return res.status(400).json({ error })

    const existing = await collection.findOne({
      userId: req.user.uid,
      name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
    })
    if (existing) {
      return res.status(200).json(sanitize(existing))
    }

    const now = new Date().toISOString()
    const record = {
      id: randomUUID(),
      userId: req.user.uid,
      name,
      createdAt: now,
      updatedAt: now,
    }
    await collection.insertOne(record)
    return res.status(201).json(sanitize(record))
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const id = req.body?.id || req.query?.id
    if (!id) {
      return res.status(400).json({ error: 'Client ID is required' })
    }

    const { name, error } = validateName(req.body?.name)
    if (error) return res.status(400).json({ error })

    const current = await collection.findOne({ id, userId: req.user.uid })
    if (!current) {
      return res.status(404).json({ error: 'Client not found' })
    }

    const oldName = current.name
    const sameName = oldName.trim().toLowerCase() === name.toLowerCase()

    if (!sameName) {
      const duplicate = await collection.findOne({
        userId: req.user.uid,
        id: { $ne: id },
        name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
      })
      if (duplicate) {
        return res.status(409).json({
          error: `"${duplicate.name}" is already in your list`,
        })
      }
    }

    const now = new Date().toISOString()
    const result = await collection.findOneAndUpdate(
      { id, userId: req.user.uid },
      { $set: { name, updatedAt: now } },
      { returnDocument: 'after' }
    )

    let assignmentsUpdated = 0
    if (!sameName) {
      const assignments = await getAssignmentsCollection()
      const updateResult = await assignments.updateMany(
        {
          userId: req.user.uid,
          clientName: {
            $regex: `^${escapeRegex(oldName)}$`,
            $options: 'i',
          },
        },
        {
          $set: {
            clientName: name,
            updatedAt: now,
          },
        }
      )
      assignmentsUpdated = updateResult.modifiedCount || 0
    }

    return res.status(200).json({
      ...sanitize(result),
      assignmentsUpdated,
    })
  }

  if (req.method === 'DELETE') {
    const id = req.query?.id || req.body?.id
    if (!id) {
      return res.status(400).json({ error: 'Client ID is required' })
    }
    const result = await collection.deleteOne({ id, userId: req.user.uid })
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Client not found' })
    }
    return res.status(200).json({ success: true, id })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default withAuth(handler)
