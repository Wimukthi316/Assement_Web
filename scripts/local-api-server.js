/**
 * Lightweight local stand-in for `vercel dev` so /api routes work with Vite's proxy.
 * Does not require a Vercel login. Loads the same api/*.js handlers used in production.
 *
 * Usage: node scripts/local-api-server.js
 * (or via npm run dev:full)
 */
import http from 'http'
import { pathToFileURL } from 'url'
import { resolve, join, extname } from 'path'
import { existsSync } from 'fs'
import { config as loadEnv } from './load-env.js'

loadEnv()

const PORT = Number(process.env.LOCAL_API_PORT || 3000)
const ROOT = resolve(process.cwd())
const API_DIR = join(ROOT, 'api')

function send(res, status, body, headers = {}) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  })
  res.end(payload)
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) return resolveBody(undefined)
      const ctype = req.headers['content-type'] || ''
      if (ctype.includes('application/json')) {
        try {
          resolveBody(JSON.parse(raw))
        } catch (err) {
          reject(err)
        }
        return
      }
      resolveBody(raw)
    })
    req.on('error', reject)
  })
}

function makeRes(nodeRes) {
  let statusCode = 200
  const api = {
    status(code) {
      statusCode = code
      return api
    },
    json(data) {
      send(nodeRes, statusCode, data)
      return api
    },
    end(data) {
      if (data !== undefined) {
        send(nodeRes, statusCode, data)
      } else {
        nodeRes.writeHead(statusCode)
        nodeRes.end()
      }
      return api
    },
    setHeader(key, value) {
      nodeRes.setHeader(key, value)
      return api
    },
    get headersSent() {
      return nodeRes.headersSent
    },
  }
  return api
}

async function loadHandler(routeName) {
  const file = join(API_DIR, `${routeName}.js`)
  if (!existsSync(file)) return null
  // Cache-bust in case files change during local edit sessions.
  const url = `${pathToFileURL(file).href}?t=${Date.now()}`
  const mod = await import(url)
  return mod.default
}

function parseUrl(reqUrl) {
  const u = new URL(reqUrl, `http://localhost:${PORT}`)
  const parts = u.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean)
  const routeName = parts[0] || ''
  const query = Object.fromEntries(u.searchParams.entries())
  return { routeName, query, pathname: u.pathname }
}

const server = http.createServer(async (req, nodeRes) => {
  // CORS for local Vite
  nodeRes.setHeader('Access-Control-Allow-Origin', '*')
  nodeRes.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
  nodeRes.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
  if (req.method === 'OPTIONS') {
    nodeRes.writeHead(204)
    nodeRes.end()
    return
  }

  try {
    const { routeName, query, pathname } = parseUrl(req.url || '/')

    if (!routeName || routeName.startsWith('_') || extname(routeName)) {
      return send(nodeRes, 404, { error: `No API route for ${pathname}` })
    }

    const handler = await loadHandler(routeName)
    if (!handler) {
      return send(nodeRes, 404, { error: `Unknown API route: ${routeName}` })
    }

    let body
    try {
      body = await readBody(req)
    } catch {
      return send(nodeRes, 400, { error: 'Invalid JSON body' })
    }

    const apiReq = {
      method: req.method,
      headers: req.headers,
      query,
      body,
      url: req.url,
    }
    const apiRes = makeRes(nodeRes)
    await handler(apiReq, apiRes)
    if (!nodeRes.headersSent) {
      send(nodeRes, 500, { error: 'Handler returned without a response' })
    }
  } catch (error) {
    console.error('local-api error:', error)
    if (!nodeRes.headersSent) {
      send(nodeRes, 500, { error: error.message || 'Internal server error' })
    }
  }
})

server.listen(PORT, () => {
  console.log(`[local-api] listening on http://localhost:${PORT}`)
  console.log(`[local-api] example: http://localhost:${PORT}/api/getAssignments`)
})
