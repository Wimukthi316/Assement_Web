const API_BASE = '/api'

let tokenGetter = async () => null
let unauthorizedHandler = null

export function setTokenGetter(getter) {
  tokenGetter = getter
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

async function request(path, options = {}) {
  const token = await tokenGetter()

  if (!token) {
    unauthorizedHandler?.()
    throw new Error('Unauthorized — please sign in')
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...options.headers,
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  let data = null
  const text = await response.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { error: text }
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      unauthorizedHandler?.()
      throw new Error(data?.error || 'Unauthorized — please sign in again')
    }
    throw new Error(data?.error || `Request failed (${response.status})`)
  }

  return data
}

export async function fetchAssignments() {
  return request('/getAssignments')
}

export async function createAssignment(assignment) {
  return request('/createAssignment', {
    method: 'POST',
    body: JSON.stringify(assignment),
  })
}

export async function updateAssignment(assignment) {
  return request('/updateAssignment', {
    method: 'PUT',
    body: JSON.stringify(assignment),
  })
}

export async function deleteAssignment(id) {
  return request(`/deleteAssignment?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function importAssignments(assignments) {
  return request('/importAssignments', {
    method: 'POST',
    body: JSON.stringify({ assignments }),
  })
}

export async function migrateLegacyData() {
  return request('/migrateLegacyData', { method: 'POST' })
}

export async function resetSeason() {
  return request('/resetSeason', { method: 'POST' })
}

export async function archiveSettled() {
  return request('/archiveSettled', {
    method: 'POST',
    body: JSON.stringify({ mode: 'settled' }),
  })
}

export async function restoreSeason(seasonId) {
  return request('/restoreSeason', {
    method: 'POST',
    body: JSON.stringify({ seasonId }),
  })
}

export async function deleteSeason(seasonId) {
  return request(`/deleteSeason?seasonId=${encodeURIComponent(seasonId)}`, {
    method: 'DELETE',
  })
}

// --- Subcontractors (saved "address book" of names) ---
export async function fetchSubcontractors() {
  return request('/subcontractors')
}

export async function createSubcontractor(name) {
  return request('/subcontractors', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
}

export async function updateSubcontractor(id, name) {
  return request('/subcontractors', {
    method: 'PUT',
    body: JSON.stringify({ id, name }),
  })
}

export async function deleteSubcontractor(id) {
  return request(`/subcontractors?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// --- Clients + module codes (shared /clients?type=… address book) ---
export async function fetchClients() {
  return request('/clients?type=client')
}

export async function createClient(name) {
  return request('/clients?type=client', {
    method: 'POST',
    body: JSON.stringify({ name, type: 'client' }),
  })
}

export async function updateClient(id, name) {
  return request('/clients?type=client', {
    method: 'PUT',
    body: JSON.stringify({ id, name, type: 'client' }),
  })
}

export async function deleteClient(id) {
  return request(`/clients?type=client&id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function fetchModules() {
  return request('/clients?type=module')
}

export async function createModule(name) {
  return request('/clients?type=module', {
    method: 'POST',
    body: JSON.stringify({ name, type: 'module' }),
  })
}

export async function updateModule(id, name) {
  return request('/clients?type=module', {
    method: 'PUT',
    body: JSON.stringify({ id, name, type: 'module' }),
  })
}

export async function deleteModule(id) {
  return request(`/clients?type=module&id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// --- Groups (Group ID + module + member clients) via /clients?type=group ---
export async function fetchGroups() {
  return request('/clients?type=group')
}

export async function createGroup({
  name,
  moduleCode = '',
  members = [],
  billingClient = '',
  assignmentNumber = '',
}) {
  return request('/clients?type=group', {
    method: 'POST',
    body: JSON.stringify({
      name,
      moduleCode,
      members,
      billingClient,
      assignmentNumber,
      type: 'group',
    }),
  })
}

export async function updateGroup(
  id,
  { name, moduleCode, members, billingClient, assignmentNumber }
) {
  return request('/clients?type=group', {
    method: 'PUT',
    body: JSON.stringify({
      id,
      name,
      moduleCode,
      members,
      billingClient,
      assignmentNumber,
      type: 'group',
    }),
  })
}

export async function deleteGroup(id) {
  return request(`/clients?type=group&id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
