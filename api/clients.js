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
 *   Groups also store moduleCode + members[] (client names under the group).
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
      list.map((doc) => {
        const clean = sanitize(doc)
        if (cfg.type === 'group') {
          return {
            ...clean,
            moduleCode: clean.moduleCode || '',
            members: Array.isArray(clean.members) ? clean.members : [],
          }
        }
        return clean
      })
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
      const clean = sanitize(existing)
      if (cfg.type === 'group') {
        return res.status(200).json({
          ...clean,
          moduleCode: clean.moduleCode || '',
          members: Array.isArray(clean.members) ? clean.members : [],
        })
      }
      return res.status(200).json(clean)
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
      record.moduleCode = String(req.body?.moduleCode || '').trim()
      record.members = normalizeMembers(req.body?.members)
    }
    await collection.insertOne(record)
    return res.status(201).json(sanitize(record))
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
      if (req.body?.moduleCode !== undefined) {
        $set.moduleCode = String(req.body.moduleCode || '').trim()
      }
      if (req.body?.members !== undefined) {
        $set.members = normalizeMembers(req.body.members)
      }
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

    const clean = sanitize(result)
    return res.status(200).json({
      ...(cfg.type === 'group'
        ? {
            ...clean,
            moduleCode: clean.moduleCode || '',
            members: Array.isArray(clean.members) ? clean.members : [],
          }
        : clean),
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
