import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { site } from '../src/data/site.ts'
import { buildRobotsTxt } from '../src/lib/seo.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DEFAULT_CONFIG_PATH = path.join(ROOT, 'deploy', 'headers.config.json')

export function buildCspString(cspDirectives) {
  return Object.entries(cspDirectives)
    .map(([directive, value]) => `${directive} ${value}`)
    .join('; ')
}

export function buildGlobalHeaders(config, siteConfig = site) {
  const headers = [
    {
      key: 'Content-Security-Policy',
      value: buildCspString(config.cspDirectives),
    },
    ...config.globalSecurityHeaders.map((entry) => ({
      key: entry.key,
      value: entry.value,
      ...(entry.comment ? { comment: entry.comment } : {}),
    })),
    {
      key: 'Cache-Control',
      value: config.defaultHtmlCacheControl,
    },
  ]

  if (!siteConfig.seo.indexable) {
    headers.push({
      key: 'X-Robots-Tag',
      value: 'noindex, nofollow',
    })
  }

  return headers
}

/**
 * Generates Cloudflare Pages / Netlify `_headers` file content.
 * Uses `! Cache-Control` in narrower path blocks so inherited `/*` Cache-Control
 * is cleanly replaced rather than comma-concatenated by Cloudflare Pages.
 */
export function buildCloudflareHeadersText(config, siteConfig = site) {
  const globalHeaders = buildGlobalHeaders(config, siteConfig)
  const lines = [
    '# Generated from deploy/headers.config.json and src/data/site.ts — do not edit by hand.',
    '',
    '/*',
  ]

  for (const header of globalHeaders) {
    if (header.comment) {
      lines.push(`  # ${header.comment}`)
    }
    lines.push(`  ${header.key}: ${header.value}`)
  }

  for (const rule of config.cacheRules) {
    lines.push('')
    lines.push(rule.cloudflarePath)
    lines.push('  ! Cache-Control')
    lines.push(`  Cache-Control: ${rule.cacheControl}`)
  }

  lines.push('')
  return lines.join('\n')
}

/**
 * Generates Vercel `vercel.json` JSON object (equivalent headers + SPA fallback rewrite).
 * On Vercel, later matching header blocks overwrite the same header key set earlier.
 */
export function buildVercelConfigObject(config, siteConfig = site) {
  const globalHeaders = buildGlobalHeaders(config, siteConfig).map(({ key, value }) => ({
    key,
    value,
  }))

  return {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    headers: [
      {
        source: '/(.*)',
        headers: globalHeaders,
      },
      ...config.cacheRules.map((rule) => ({
        source: rule.vercelSource,
        headers: [
          {
            key: 'Cache-Control',
            value: rule.cacheControl,
          },
        ],
      })),
    ],
    rewrites: [config.spaRewrite],
  }
}

/**
 * Resolves the effective HTTP response headers for a URL path under Cloudflare Pages `_headers` rules.
 */
export function resolveHeadersForPathFromCloudflare(headersText, requestPath) {
  const blocks = []
  let current = null

  for (const rawLine of headersText.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t')) {
      current = { pattern: trimmed, operations: [] }
      blocks.push(current)
      continue
    }

    if (!current) continue
    if (trimmed.startsWith('! ')) {
      current.operations.push({ type: 'delete', key: trimmed.slice(2).trim() })
    } else {
      const colonIdx = trimmed.indexOf(':')
      if (colonIdx !== -1) {
        current.operations.push({
          type: 'set',
          key: trimmed.slice(0, colonIdx).trim(),
          value: trimmed.slice(colonIdx + 1).trim(),
        })
      }
    }
  }

  const out = {}
  const setKey = (k, v) => {
    const existing = Object.keys(out).find((e) => e.toLowerCase() === k.toLowerCase())
    if (existing) {
      out[existing] = `${out[existing]}, ${v}`
    } else {
      out[k] = v
    }
  }
  const delKey = (k) => {
    const existing = Object.keys(out).find((e) => e.toLowerCase() === k.toLowerCase())
    if (existing) delete out[existing]
  }

  for (const block of blocks) {
    if (!matchesCloudflarePattern(block.pattern, requestPath)) continue
    for (const op of block.operations) {
      if (op.type === 'delete') delKey(op.key)
      else setKey(op.key, op.value)
    }
  }
  return out
}

function matchesCloudflarePattern(pattern, requestPath) {
  if (pattern === '/*') return true
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1)
    return requestPath.startsWith(prefix)
  }
  return requestPath === pattern
}

/**
 * Resolves the effective HTTP response headers for a URL path under Vercel `vercel.json` rules.
 */
export function resolveHeadersForPathFromVercel(vercelConfig, requestPath) {
  const out = {}
  for (const block of vercelConfig.headers) {
    const regex = new RegExp(`^${block.source}$`)
    if (!regex.test(requestPath)) continue
    for (const h of block.headers) {
      const existing = Object.keys(out).find((e) => e.toLowerCase() === h.key.toLowerCase())
      if (existing) delete out[existing]
      out[h.key] = h.value
    }
  }
  return out
}

export async function generateHostingConfig({
  rootDir = ROOT,
  configPath = DEFAULT_CONFIG_PATH,
  siteConfig = site,
} = {}) {
  const rawConfig = await fs.readFile(configPath, 'utf8')
  const config = JSON.parse(rawConfig)

  const headersText = buildCloudflareHeadersText(config, siteConfig)
  const vercelObj = buildVercelConfigObject(config, siteConfig)
  const vercelText = `${JSON.stringify(vercelObj, null, 2)}\n`
  const robotsText = buildRobotsTxt(siteConfig.seo)

  const publicDir = path.join(rootDir, 'public')
  await fs.mkdir(publicDir, { recursive: true })
  await fs.writeFile(path.join(publicDir, '_headers'), headersText, 'utf8')
  await fs.writeFile(path.join(publicDir, 'robots.txt'), robotsText, 'utf8')
  await fs.writeFile(path.join(rootDir, 'vercel.json'), vercelText, 'utf8')

  return { headersText, vercelText, vercelObj, robotsText }
}

const isDirect =
  process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href

if (isDirect) {
  await generateHostingConfig()
  console.log('Generated public/_headers, vercel.json, and public/robots.txt')
}
