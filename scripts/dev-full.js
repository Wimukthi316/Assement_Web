/**
 * Local full-stack without requiring `vercel login`:
 *   - API:  scripts/local-api-server.js  → :3000
 *   - Web:  vite                         → :5173 (proxies /api → :3000)
 */
import { spawn } from 'child_process'

function run(command, args, name) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, FORCE_COLOR: '1' },
  })
  child.on('exit', (code, signal) => {
    if (signal) {
      console.log(`[${name}] stopped (${signal})`)
      return
    }
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`)
      process.exitCode = code
    }
  })
  return child
}

console.log('AssignTrack local stack')
console.log('  API  → http://localhost:3000')
console.log('  Web  → http://localhost:5173  (/api proxied to API)\n')

const api = run('node', ['scripts/local-api-server.js'], 'api')
await new Promise((r) => setTimeout(r, 800))
const web = run('npx', ['vite', '--port', '5173', '--strictPort'], 'vite')

function shutdown() {
  for (const child of [api, web]) {
    try {
      child.kill('SIGTERM')
    } catch {
      /* ignore */
    }
  }
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
