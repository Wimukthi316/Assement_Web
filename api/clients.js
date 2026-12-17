import { randomUUID } from 'crypto'
import { withAuth } from './_lib/authMiddleware.js'
import {
  getClientsCollection,
  getModulesCollection,
  getGroupsCollection,
  getAssignmentsCollection,
} from './_lib/mongodb.js'

function sanitize(doc) {
  if (!doc) return null
  const { _id, ...rest } = doc
  return rest
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function resolveType(req) {
  const raw = (req.query?.type || req.body?.type || 'client').toString().toLowerCase()
  if (raw === 'module' || raw === 'modules' || raw === 'modulecode') return 'module'
  if (raw === 'group' || raw === 'groups') return 'group'
  return 'client'
}

function normalizeMembers(value) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const out = []
  for (const raw of value) {
    const name = String(raw || '').trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out.slice(0, 40)
}

function normalizeGroupFields(body = {}) {
  return {
    moduleCode: String(body.moduleCode || '').trim(),
    members: normalizeMembers(body.members),
    billingClient: String(body.billingClient || '').trim(),
    assignmentNumber: String(body.assignmentNumber || '').trim(),
  }
}

function shapeGroup(doc) {
  const clean = sanitize(doc)
  if (!clean) return null
  return {
    ...clean,
    moduleCode: clean.moduleCode || '',
    members: Array.isArray(clean.members) ? clean.members : [],
    billingClient: clean.billingClient || '',
    assignmentNumber: clean.assignmentNumber || '',
  }
}

function typeConfig(type) {
  if (type === 'module') {
    return {
      type: 'module',
      label: 'Module code',
      getCollection: getModulesCollection,
      assignmentField: 'moduleCode',
      notFound: 'Module code not found',
      idRequired: 'Module code ID is required',
      nameRequired: 'Module code is required',
    }
  }
  if (type === 'group') {
    return {
      type: 'group',
      label: 'Group ID',
      getCollection: getGroupsCollection,
      assignmentField: 'groupId',
      notFound: 'Group not found',
      idRequired: 'Group ID record is required',
      nameRequired: 'Group ID is required',
    }
  }
  return {
    type: 'client',
    label: 'Client',
    getCollection: getClientsCollection,
    assignmentField: 'clientName',
    notFound: 'Client not found',
    idRequired: 'Client ID is required',
    nameRequired: 'Client name is required',
  }
}

function validateName(name, nameRequired) {
  const trimmed = (name || '').trim()
  if (!trimmed) return { error: nameRequired }
  if (trimmed.length > 120) return { error: 'Name is too long (max 120 characters)' }
  return { name: trimmed }
}

/**
 * Shared address book (one Hobby serverless fn):
 *   ?type=client (default) | ?type=module | ?type=group
 *   Groups store: moduleCode, members[], billingClient, assignmentNumber.
 */
async function handler(req, res) {
  const cfg = typeConfig(resolveType(req))
  const collection = await cfg.getCollection()

  if (req.method === 'GET') {
    const list = await collection
      .find({ userId: req.user.uid })
      .sort({ name: 1 })
      .toArray()
    return res.status(200).json(
      list.map((doc) => (cfg.type === 'group' ? shapeGroup(doc) : sanitize(doc)))
    )
  }

  if (req.method === 'POST') {
    const { name, error } = validateName(req.body?.name, cfg.nameRequired)
    if (error) return res.status(400).json({ error })

    const existing = await collection.findOne({
      userId: req.user.uid,
      name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
    })
    if (existing) {
      if (cfg.type === 'group') return res.status(200).json(shapeGroup(existing))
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
    if (cfg.type === 'group') {
      Object.assign(record, normalizeGroupFields(req.body))
    }
    await collection.insertOne(record)
    return res.status(201).json(cfg.type === 'group' ? shapeGroup(record) : sanitize(record))
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const id = req.body?.id || req.query?.id
    if (!id) {
      return res.status(400).json({ error: cfg.idRequired })
    }

    const { name, error } = validateName(req.body?.name, cfg.nameRequired)
    if (error) return res.status(400).json({ error })

    const current = await collection.findOne({ id, userId: req.user.uid })
    if (!current) {
      return res.status(404).json({ error: cfg.notFound })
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
    const $set = { name, updatedAt: now }
    if (cfg.type === 'group') {
      Object.assign($set, normalizeGroupFields(req.body))
    }

    const result = await collection.findOneAndUpdate(
      { id, userId: req.user.uid },
      { $set },
      { returnDocument: 'after' }
    )

    let assignmentsUpdated = 0
    if (!sameName) {
      const assignments = await getAssignmentsCollection()
      const updateResult = await assignments.updateMany(
        {
          userId: req.user.uid,
          [cfg.assignmentField]: {
            $regex: `^${escapeRegex(oldName)}$`,
            $options: 'i',
          },
        },
        {
          $set: {
            [cfg.assignmentField]: name,
            updatedAt: now,
          },
        }
      )
      assignmentsUpdated = updateResult.modifiedCount || 0
    }

    return res.status(200).json({
      ...(cfg.type === 'group' ? shapeGroup(result) : sanitize(result)),
      assignmentsUpdated,
    })
  }

  if (req.method === 'DELETE') {
    const id = req.query?.id || req.body?.id
    if (!id) {
      return res.status(400).json({ error: cfg.idRequired })
    }
    const result = await collection.deleteOne({ id, userId: req.user.uid })
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: cfg.notFound })
    }
    return res.status(200).json({ success: true, id })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default withAuth(handler)
