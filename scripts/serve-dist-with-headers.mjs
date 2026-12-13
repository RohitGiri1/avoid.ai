import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveHeadersForPathFromCloudflare } from './generate-hosting-config.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST_DIR = path.join(ROOT, 'dist')

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_TYPES[ext] || 'application/octet-stream'
}

function parseCliArgs() {
  let port = Number(process.env.PORT || 4173)
  let host = process.env.HOST || '127.0.0.1'
  let distDir = DIST_DIR

  const args = process.argv.slice(2)
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) port = Number(args[++i])
    else if (args[i] === '--host' && args[i + 1]) host = args[++i]
    else if (args[i] === '--dir' && args[i + 1]) distDir = path.resolve(args[++i])
  }
  return { port, host, distDir }
}

async function fileExists(absPath) {
  try {
    const stat = await fs.stat(absPath)
    return stat.isFile()
  } catch {
    return false
  }
}

export async function createDistHeaderServer({ distDir = DIST_DIR } = {}) {
  const headersFile = path.join(distDir, '_headers')
  const fallbackHeadersFile = path.join(ROOT, 'public', '_headers')
  const headersText = await fs
    .readFile(headersFile, 'utf8')
    .catch(() => fs.readFile(fallbackHeadersFile, 'utf8'))

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET'
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Method Not Allowed')
      return
    }

    const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`)
    const reqPath = decodeURIComponent(urlObj.pathname)
    const relPath = reqPath.replace(/^\/+/, '')

    // Prevent directory traversal outside distDir
    const candidate = path.resolve(distDir, relPath)
    if (!candidate.startsWith(distDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Forbidden')
      return
    }

    let targetFile = null
    if (relPath === '') {
      targetFile = path.join(distDir, 'index.html')
    } else if (await fileExists(candidate)) {
      targetFile = candidate
    } else if (!path.extname(relPath) && !reqPath.startsWith('/assets/') && !reqPath.startsWith('/test-docs/')) {
      // Extensionless application routes fall back to index.html (SPA fallback)
      targetFile = path.join(distDir, 'index.html')
    }

    if (!targetFile) {
      const headers = resolveHeadersForPathFromCloudflare(headersText, reqPath)
      res.writeHead(404, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
    }

    const body = await fs.readFile(targetFile)
    const headers = resolveHeadersForPathFromCloudflare(headersText, reqPath)
    res.writeHead(200, {
      ...headers,
      'Content-Type': getMimeType(targetFile),
      'Content-Length': String(body.length),
    })

    if (method === 'HEAD') {
      res.end()
    } else {
      res.end(body)
    }
  })

  return server
}

const isDirect =
  process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href

if (isDirect) {
  const { port, host, distDir } = parseCliArgs()
  const server = await createDistHeaderServer({ distDir })
  server.listen(port, host, () => {
    console.log(`Serving ${distDir} with production headers at http://${host}:${port}`)
  })
}
