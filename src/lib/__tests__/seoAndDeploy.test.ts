import { spawnSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import zlib from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { build as viteBuild } from 'vite'
import { site, type SiteConfig } from '@/data/site'
import { isMobilePhoneViewport } from '@/hooks/useMobileScreenLock'
import { getRouteMeta } from '@/lib/routeMeta'
import {
  buildHeadTags,
  buildNoscriptHtml,
  buildRobotsTxt,
  isValidSiteUrl,
  normalizeSiteUrl,
  transformIndexHtmlWithSeo,
} from '@/lib/seo'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const CHECK_PRELAUNCH_SCRIPT = path.join(ROOT_DIR, 'scripts', 'check-prelaunch.mjs')
const CHECK_BUDGET_SCRIPT = path.join(ROOT_DIR, 'scripts', 'check-budget.mjs')
const HOSTING_CONFIG_SCRIPT = path.join(ROOT_DIR, 'scripts', 'generate-hosting-config.mjs')

interface BudgetCheckEntry {
  id: string
  passed: boolean
}

interface BudgetResult {
  passed: boolean
  exitCode: number
  checks: BudgetCheckEntry[]
}

interface PrelaunchTodo {
  file: string
  path: string
  value: string
}

interface PrelaunchResult {
  exitCode: number
  todos: PrelaunchTodo[]
}

interface HostingModule {
  buildCloudflareHeadersText: (config: Record<string, unknown>, siteConfig?: SiteConfig) => string
  buildVercelConfigObject: (
    config: Record<string, unknown>,
    siteConfig?: SiteConfig,
  ) => Record<string, unknown> & { rewrites: Array<{ source: string; destination: string }> }
  generateHostingConfig: (opts?: {
    rootDir?: string
    configPath?: string
    siteConfig?: SiteConfig
  }) => Promise<{
    headersText: string
    vercelText: string
    vercelObj: Record<string, unknown> & { rewrites: Array<{ source: string; destination: string }> }
    robotsText: string
  }>
  resolveHeadersForPathFromCloudflare: (
    headersText: string,
    requestPath: string,
  ) => Record<string, string>
  resolveHeadersForPathFromVercel: (
    vercelObj: Record<string, unknown>,
    requestPath: string,
  ) => Record<string, string>
}

const tempDirs: string[] = []

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) await fs.rm(dir, { recursive: true, force: true })
  }
})

function cloneSite(overrides: Partial<SiteConfig> = {}): SiteConfig {
  return {
    ...site,
    ...overrides,
    investor: { ...site.investor, ...(overrides.investor ?? {}) },
    contact: { ...site.contact, ...(overrides.contact ?? {}) },
    founder: { ...site.founder, ...(overrides.founder ?? {}) },
    cofounderSlot: { ...site.cofounderSlot, ...(overrides.cofounderSlot ?? {}) },
    ask: { ...site.ask, ...(overrides.ask ?? {}) },
    seo: { ...site.seo, ...(overrides.seo ?? {}) },
  }
}

describe('P13 SEO metadata, icons, robots, and noscript helpers', () => {
  it('validates and normalizes siteUrl values cleanly', () => {
    expect(isValidSiteUrl('TODO')).toBe(false)
    expect(isValidSiteUrl('')).toBe(false)
    expect(isValidSiteUrl('ftp://avoid.ai')).toBe(false)
    expect(isValidSiteUrl('https://avoid.ai/')).toBe(true)
    expect(normalizeSiteUrl('TODO')).toBeNull()
    expect(normalizeSiteUrl('https://avoid.ai/')).toBe('https://avoid.ai')
  })

  it('omits canonical and og:url and keeps relative image when siteUrl is TODO while enforcing noindex', () => {
    const rawHtml =
      '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>x</title></head><body><div id="root"></div></body></html>'
    const out = transformIndexHtmlWithSeo(rawHtml, site)

    expect(out).toContain('<title>avoid: Avoid before it happens.</title>')
    expect(out).toContain('name="theme-color" content="#f7f5f0"')
    expect(out).toContain('name="color-scheme" content="light"')
    expect(out).toContain('name="robots" content="noindex, nofollow"')
    expect(out).not.toContain('rel="canonical"')
    expect(out).not.toContain('property="og:url"')
    expect(out).toContain('property="og:image" content="/og.png"')
    expect(out).toContain('property="og:image:width" content="1200"')
    expect(out).toContain('property="og:image:height" content="630"')
    expect(out).toContain('name="twitter:card" content="summary_large_image"')
    expect(out).toContain('rel="manifest" href="/site.webmanifest"')
    expect(out).toContain('rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"')
    expect(out).toContain('<noscript>')
  })

  it('emits canonical link and absolute OG/Twitter URLs when siteUrl is configured, and drops noindex when indexable is true', () => {
    const configured = cloneSite({
      seo: {
        siteUrl: 'https://avoid.ai/',
        title: site.seo.title,
        description: site.seo.description,
        indexable: true,
      },
    })
    const tags = buildHeadTags(configured)
    expect(tags.find((t) => t.attrs.rel === 'canonical')?.attrs.href).toBe('https://avoid.ai/')
    expect(tags.find((t) => t.attrs.property === 'og:url')?.attrs.content).toBe('https://avoid.ai/')
    expect(tags.find((t) => t.attrs.property === 'og:image')?.attrs.content).toBe(
      'https://avoid.ai/og.png',
    )
    expect(tags.find((t) => t.attrs.name === 'twitter:image')?.attrs.content).toBe(
      'https://avoid.ai/og.png',
    )
    expect(tags.some((t) => t.attrs.name === 'robots')).toBe(false)
  })

  it('builds built index.html via Vite transformIndexHtml without errors', async () => {
    const res = await viteBuild({ logLevel: 'silent', build: { write: false } })
    const bundles = Array.isArray(res) ? res : [res]
    const outputs = bundles.flatMap((bundle) => ('output' in bundle ? bundle.output : []))
    const htmlAsset = outputs.find((o) => o.type === 'asset' && o.fileName === 'index.html')
    expect(htmlAsset).toBeTruthy()
    const html = htmlAsset && htmlAsset.type === 'asset' ? String(htmlAsset.source) : ''
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('<title>avoid: Avoid before it happens.</title>')
    expect(html).toContain('name="robots" content="noindex, nofollow"')
    expect(html).toContain('property="og:image" content="/og.png"')
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html).not.toContain('rel="canonical"')
    expect(html).toContain('<noscript>')
  })

  it('generates robots.txt from seo.indexable', () => {
    expect(buildRobotsTxt({ ...site.seo, indexable: false })).toBe('User-agent: *\nDisallow: /\n')
    expect(buildRobotsTxt({ ...site.seo, indexable: true })).toBe('User-agent: *\nAllow: /\n')
  })

  it('builds noscript HTML with tagline and optional email without exposing TODO', () => {
    const defaultNoscript = buildNoscriptHtml(site)
    expect(defaultNoscript).toContain('Avoid before it happens.')
    expect(defaultNoscript).toContain('JavaScript is required')
    expect(defaultNoscript).not.toContain('TODO')
    expect(defaultNoscript).not.toContain('mailto:')

    const withEmail = buildNoscriptHtml(
      cloneSite({ contact: { email: 'founder@avoid.ai', linkedin: 'https://linkedin.com/in/x' } }),
    )
    expect(withEmail).toContain('mailto:founder@avoid.ai')
  })
})

describe('P13 route meta & announcement helper', () => {
  it('returns titles and announcements for all known routes and 404 fallback', () => {
    expect(getRouteMeta('/')).toEqual({
      title: 'avoid: Avoid before it happens.',
      label: 'Avoid story',
      announcement: 'Navigated to Avoid story',
    })
    expect(getRouteMeta('/demo/underwriting').title).toBe('Underwriting Demo | Avoid')
    expect(getRouteMeta('/demo/compliance').announcement).toBe('Navigated to Compliance Demo')
    expect(getRouteMeta('/team').announcement).toBe('Navigated to Team')
    expect(getRouteMeta('/unknown-path').title).toBe('Page not found | Avoid')
  })
})

describe('P13 hosting headers config & SPA fallback parity', () => {
  it('produces semantically identical headers across Cloudflare _headers and vercel.json and is idempotent via CLI', async () => {
    const hostingMod = (await import(pathToFileURL(HOSTING_CONFIG_SCRIPT).href)) as HostingModule
    const tmp = await makeTempDir('avoid-headers-')
    await fs.mkdir(path.join(tmp, 'public'), { recursive: true })
    const configPath = path.join(ROOT_DIR, 'deploy', 'headers.config.json')

    const run1 = await hostingMod.generateHostingConfig({
      rootDir: tmp,
      configPath,
      siteConfig: site,
    })
    const run2 = await hostingMod.generateHostingConfig({
      rootDir: tmp,
      configPath,
      siteConfig: site,
    })
    expect(run1.headersText).toBe(run2.headersText)
    expect(run1.vercelText).toBe(run2.vercelText)
    expect(run1.robotsText).toBe(run2.robotsText)

    const cliRes = spawnSync('node', [HOSTING_CONFIG_SCRIPT], { cwd: ROOT_DIR, encoding: 'utf8' })
    expect(cliRes.status).toBe(0)

    const testPaths = [
      '/',
      '/index.html',
      '/team',
      '/demo/underwriting',
      '/assets/index-abc123.js',
      '/test-docs/manifest.json',
      '/test-docs/pack-a/doc.pdf',
      '/og.png',
      '/favicon.svg',
      '/favicon-32x32.png',
      '/apple-touch-icon.png',
      '/site.webmanifest',
      '/robots.txt',
    ]

    for (const p of testPaths) {
      const cfHeaders = hostingMod.resolveHeadersForPathFromCloudflare(run1.headersText, p)
      const vercelHeaders = hostingMod.resolveHeadersForPathFromVercel(run1.vercelObj, p)
      expect(cfHeaders, `Header mismatch at path ${p}`).toEqual(vercelHeaders)
      expect(cfHeaders['Content-Security-Policy']).toContain("frame-ancestors 'none'")
      expect(cfHeaders['X-Robots-Tag']).toBe('noindex, nofollow')
    }

    expect(
      hostingMod.resolveHeadersForPathFromCloudflare(run1.headersText, '/assets/app.js')[
        'Cache-Control'
      ],
    ).toBe('public, max-age=31536000, immutable')
    expect(
      hostingMod.resolveHeadersForPathFromCloudflare(run1.headersText, '/team')['Cache-Control'],
    ).toBe('no-cache, must-revalidate')
    expect(
      hostingMod.resolveHeadersForPathFromCloudflare(run1.headersText, '/test-docs/manifest.json')[
        'Cache-Control'
      ],
    ).toBe('public, max-age=3600, must-revalidate')
    expect(
      hostingMod.resolveHeadersForPathFromCloudflare(run1.headersText, '/og.png')['Cache-Control'],
    ).toBe('public, max-age=86400')

    const rewriteRegex = new RegExp(`^${run1.vercelObj.rewrites[0].source}$`)
    expect(rewriteRegex.test('/team')).toBe(true)
    expect(rewriteRegex.test('/demo/underwriting')).toBe(true)
    expect(rewriteRegex.test('/assets/missing.js')).toBe(false)
    expect(rewriteRegex.test('/test-docs/missing.pdf')).toBe(false)
    expect(rewriteRegex.test('/og.png')).toBe(false)
  })

  it('omits X-Robots-Tag when indexable is true', async () => {
    const hostingMod = (await import(pathToFileURL(HOSTING_CONFIG_SCRIPT).href)) as HostingModule
    const rawConfig = await fs.readFile(
      path.join(ROOT_DIR, 'deploy', 'headers.config.json'),
      'utf8',
    )
    const config = JSON.parse(rawConfig) as Record<string, unknown>
    const indexableSite = cloneSite({
      seo: { ...site.seo, indexable: true, siteUrl: 'https://avoid.ai' },
    })

    const headersText = hostingMod.buildCloudflareHeadersText(config, indexableSite)
    const vercelObj = hostingMod.buildVercelConfigObject(config, indexableSite)
    expect(headersText).not.toContain('X-Robots-Tag')
    expect(JSON.stringify(vercelObj)).not.toContain('X-Robots-Tag')
  })
})

describe('P13 size budget script', () => {
  async function writeFakeDist({
    mainBytes,
    storyBytes,
    lazyBytes,
    testDocsBytes,
  }: {
    mainBytes: number
    storyBytes: number
    lazyBytes: number
    testDocsBytes: number
  }) {
    const root = await makeTempDir('avoid-budget-')
    const assetsDir = path.join(root, 'dist', 'assets')
    const testDocsDir = path.join(root, 'public', 'test-docs')
    await fs.mkdir(assetsDir, { recursive: true })
    await fs.mkdir(testDocsDir, { recursive: true })

    const makeGzTarget = (targetGzBytes: number, seedOffset: number) => {
      const raw = Buffer.alloc(targetGzBytes * 2)
      let s = (0x9e3779b9 + seedOffset) >>> 0
      for (let i = 0; i < raw.length; i++) {
        s ^= s << 13
        s ^= s >>> 17
        s ^= s << 5
        raw[i] = (s >>> 0) & 0xff
      }
      let hi = raw.length
      let lo = 0
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (zlib.gzipSync(raw.subarray(0, mid)).length < targetGzBytes) lo = mid + 1
        else hi = mid
      }
      return raw.subarray(0, lo)
    }

    await fs.writeFile(path.join(assetsDir, 'index-AAA111.js'), makeGzTarget(mainBytes, 1))
    await fs.writeFile(path.join(assetsDir, 'Story-BBB222.js'), makeGzTarget(storyBytes, 2))
    await fs.writeFile(path.join(assetsDir, 'Team-CCC333.js'), makeGzTarget(lazyBytes, 3))
    await fs.writeFile(
      path.join(root, 'dist', 'index.html'),
      '<script type="module" src="/assets/index-AAA111.js"></script>',
    )
    await fs.writeFile(path.join(testDocsDir, 'sample.bin'), Buffer.alloc(testDocsBytes, 7))
    return root
  }

  it('passes when all chunks and test-docs are within budget and fails when exceeded', async () => {
    const budgetMod = (await import(pathToFileURL(CHECK_BUDGET_SCRIPT).href)) as {
      runBudgetCheck: (opts?: { rootDir?: string }) => Promise<BudgetResult>
    }

    const passingRoot = await writeFakeDist({
      mainBytes: 50_000,
      storyBytes: 20_000,
      lazyBytes: 10_000,
      testDocsBytes: 100_000,
    })
    const passRes = await budgetMod.runBudgetCheck({ rootDir: passingRoot })
    expect(passRes.passed).toBe(true)
    expect(passRes.exitCode).toBe(0)

    const failingStoryRoot = await writeFakeDist({
      mainBytes: 50_000,
      storyBytes: 60_000,
      lazyBytes: 10_000,
      testDocsBytes: 100_000,
    })
    const failRes = await budgetMod.runBudgetCheck({ rootDir: failingStoryRoot })
    expect(failRes.passed).toBe(false)
    expect(failRes.exitCode).toBe(1)
    expect(failRes.checks.find((c) => c.id === 'story-chunk')?.passed).toBe(false)
  })
})

describe('P13 prelaunch seo.siteUrl validation', () => {
  it('flags site.seo.siteUrl = TODO on the live repo and passes when valid https URL is filled', async () => {
    const prelaunchMod = (await import(pathToFileURL(CHECK_PRELAUNCH_SCRIPT).href)) as {
      runPrelaunchCheck: (rootDir?: string) => Promise<PrelaunchResult>
    }

    const repoRes = await prelaunchMod.runPrelaunchCheck(ROOT_DIR)
    expect(repoRes.exitCode).toBe(1)
    expect(repoRes.todos.some((t) => t.path === 'site.seo.siteUrl')).toBe(true)

    const tmp = await makeTempDir('avoid-prelaunch-seo-')
    await fs.mkdir(path.join(tmp, 'src', 'data'), { recursive: true })
    await fs.mkdir(path.join(tmp, 'public'), { recursive: true })

    const makeSite = (siteUrlLiteral: string) => `export const site = {
      contact: { email: 'founder@avoid.ai', linkedin: 'https://linkedin.com/in/founder' },
      ask: {
        amountInr: 5_000_000,
        useOfFunds: [
          { id: 'eng', label: 'Engineering', percent: 60 },
          { id: 'ops', label: 'Ops', percent: 40 },
        ],
      },
      seo: {
        siteUrl: ${siteUrlLiteral},
        title: 'avoid: Avoid before it happens.',
        description: 'Demo',
        indexable: false,
      },
    }`

    await fs.writeFile(path.join(tmp, 'src', 'data', 'site.ts'), makeSite("'TODO'"))
    const todoSeoRes = await prelaunchMod.runPrelaunchCheck(tmp)
    expect(todoSeoRes.exitCode).toBe(1)
    expect(todoSeoRes.todos.some((t) => t.path === 'site.seo.siteUrl')).toBe(true)

    await fs.writeFile(path.join(tmp, 'src', 'data', 'site.ts'), makeSite("'not-a-valid-url'"))
    const invalidSeoRes = await prelaunchMod.runPrelaunchCheck(tmp)
    expect(invalidSeoRes.exitCode).toBe(1)
    expect(invalidSeoRes.todos.some((t) => t.path === 'site.seo.siteUrl')).toBe(true)

    await fs.writeFile(path.join(tmp, 'src', 'data', 'site.ts'), makeSite("'https://avoid.ai'"))
    const validSeoRes = await prelaunchMod.runPrelaunchCheck(tmp)
    expect(validSeoRes.exitCode).toBe(0)
  })
})

describe('Mobile screen lock breakpoint logic', () => {
  it('locks mobile phone viewports and opens site for tablet, laptop, and desktop viewports', () => {
    expect(isMobilePhoneViewport({ width: 360, height: 800, coarsePointer: true })).toBe(true)
    expect(isMobilePhoneViewport({ width: 390, height: 844, coarsePointer: true })).toBe(true)
    expect(isMobilePhoneViewport({ width: 430, height: 932, coarsePointer: true })).toBe(true)
    expect(isMobilePhoneViewport({ width: 767, height: 1024, coarsePointer: false })).toBe(true)
    expect(isMobilePhoneViewport({ width: 844, height: 390, coarsePointer: true })).toBe(true)

    expect(isMobilePhoneViewport({ width: 768, height: 1024, coarsePointer: true })).toBe(false)
    expect(isMobilePhoneViewport({ width: 1024, height: 768, coarsePointer: true })).toBe(false)
    expect(isMobilePhoneViewport({ width: 1280, height: 800, coarsePointer: false })).toBe(false)
    expect(isMobilePhoneViewport({ width: 1440, height: 900, coarsePointer: false })).toBe(false)
  })
})
