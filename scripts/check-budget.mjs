import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DEFAULT_BUDGETS_PATH = path.join(ROOT, 'deploy', 'budgets.json')

function formatKb(bytes) {
  return `${(bytes / 1000).toFixed(2)} kB`
}

function formatMb(bytes) {
  return `${(bytes / 1_000_000).toFixed(2)} MB`
}

async function getRecursiveDirSize(dirPath) {
  let total = 0
  let entries = []
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const entry of entries) {
    const abs = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      total += await getRecursiveDirSize(abs)
    } else if (entry.isFile()) {
      const stat = await fs.stat(abs)
      total += stat.size
    }
  }
  return total
}

/** Measures raw and gzip size (compressionLevel 9, matching Vite readout) for a JS asset. */
async function measureJsFile(filePath) {
  const buf = await fs.readFile(filePath)
  const gzipBytes = zlib.gzipSync(buf).length
  return { rawBytes: buf.length, gzipBytes }
}

/**
 * Extracts static JS module references from index.html plus matching Story chunk
 * so initial `/` load JS covers entry + modulepreload chunks + Story route chunk.
 */
function extractInitialHtmlJsFiles(indexHtml) {
  const matches = new Set()
  const scriptRe = /<(?:script|link)\b[^>]+?(?:src|href)=["']\/assets\/([^"']+\.js)["']/gi
  for (const match of indexHtml.matchAll(scriptRe)) {
    matches.add(match[1])
  }
  return [...matches]
}

export async function runBudgetCheck({
  rootDir = ROOT,
  budgetsPath = DEFAULT_BUDGETS_PATH,
} = {}) {
  const budgets = JSON.parse(await fs.readFile(budgetsPath, 'utf8'))
  const distAssetsDir = path.join(rootDir, 'dist', 'assets')
  const indexHtmlPath = path.join(rootDir, 'dist', 'index.html')
  const testDocsDir = path.join(rootDir, 'public', 'test-docs')

  const assetEntries = await fs.readdir(distAssetsDir)
  const jsFiles = assetEntries.filter((f) => f.endsWith('.js')).sort()

  const mainEntryName = jsFiles.find((f) => /^index-[^/]+\.js$/.test(f))
  const storyChunkName = jsFiles.find((f) => /^Story-[^/]+\.js$/.test(f))

  if (!mainEntryName) {
    throw new Error(`Missing main entry chunk (index-*.js) in ${distAssetsDir}`)
  }
  if (!storyChunkName) {
    throw new Error(`Missing Story chunk (Story-*.js) in ${distAssetsDir}`)
  }

  const measuredChunks = {}
  for (const fileName of jsFiles) {
    measuredChunks[fileName] = await measureJsFile(path.join(distAssetsDir, fileName))
  }

  const mainEntry = { fileName: mainEntryName, ...measuredChunks[mainEntryName] }
  const storyChunk = { fileName: storyChunkName, ...measuredChunks[storyChunkName] }

  const lazyRouteChunks = jsFiles
    .filter((f) => f !== mainEntryName && f !== storyChunkName)
    .map((fileName) => ({ fileName, ...measuredChunks[fileName] }))

  const indexHtml = await fs.readFile(indexHtmlPath, 'utf8')
  const initialSet = new Set([mainEntryName, storyChunkName, ...extractInitialHtmlJsFiles(indexHtml)])
  const initialHomeJsFiles = [...initialSet].filter((f) => measuredChunks[f])
  const initialHomeJsGzipBytes = initialHomeJsFiles.reduce(
    (sum, name) => sum + measuredChunks[name].gzipBytes,
    0,
  )

  const testDocsTotalBytes = await getRecursiveDirSize(testDocsDir)

  const checks = [
    {
      id: 'main-entry',
      label: `Main entry (${mainEntry.fileName})`,
      actualBytes: mainEntry.gzipBytes,
      budgetBytes: budgets.maxMainEntryGzipBytes,
      formattedActual: `${formatKb(mainEntry.gzipBytes)} gzip`,
      formattedBudget: `${formatKb(budgets.maxMainEntryGzipBytes)} gzip`,
      passed: mainEntry.gzipBytes <= budgets.maxMainEntryGzipBytes,
    },
    {
      id: 'story-chunk',
      label: `Story chunk (${storyChunk.fileName})`,
      actualBytes: storyChunk.gzipBytes,
      budgetBytes: budgets.maxStoryChunkGzipBytes,
      formattedActual: `${formatKb(storyChunk.gzipBytes)} gzip`,
      formattedBudget: `${formatKb(budgets.maxStoryChunkGzipBytes)} gzip`,
      passed: storyChunk.gzipBytes <= budgets.maxStoryChunkGzipBytes,
    },
    ...lazyRouteChunks.map((chunk) => ({
      id: `lazy-${chunk.fileName}`,
      label: `Lazy/shared chunk (${chunk.fileName})`,
      actualBytes: chunk.gzipBytes,
      budgetBytes: budgets.maxLazyRouteChunkGzipBytes,
      formattedActual: `${formatKb(chunk.gzipBytes)} gzip`,
      formattedBudget: `${formatKb(budgets.maxLazyRouteChunkGzipBytes)} gzip`,
      passed: chunk.gzipBytes <= budgets.maxLazyRouteChunkGzipBytes,
    })),
    {
      id: 'initial-home-js',
      label: `Total initial JS for "/" (${initialHomeJsFiles.join(' + ')})`,
      actualBytes: initialHomeJsGzipBytes,
      budgetBytes: budgets.maxInitialHomeJsGzipBytes,
      formattedActual: `${formatKb(initialHomeJsGzipBytes)} gzip`,
      formattedBudget: `${formatKb(budgets.maxInitialHomeJsGzipBytes)} gzip`,
      passed: initialHomeJsGzipBytes <= budgets.maxInitialHomeJsGzipBytes,
    },
    {
      id: 'test-docs',
      label: 'public/test-docs total size',
      actualBytes: testDocsTotalBytes,
      budgetBytes: budgets.maxTestDocsTotalBytes,
      formattedActual: `${formatKb(testDocsTotalBytes)} (${formatMb(testDocsTotalBytes)})`,
      formattedBudget: `${formatMb(budgets.maxTestDocsTotalBytes)}`,
      passed: testDocsTotalBytes <= budgets.maxTestDocsTotalBytes,
    },
  ]

  const failed = checks.filter((c) => !c.passed)
  return {
    passed: failed.length === 0,
    exitCode: failed.length === 0 ? 0 : 1,
    checks,
    mainEntry,
    storyChunk,
    lazyRouteChunks,
    initialHomeJsFiles,
    initialHomeJsGzipBytes,
    testDocsTotalBytes,
  }
}

export function formatBudgetReport(result) {
  const lines = ['=== Avoid Bundle & Asset Size Budgets ===', '']
  for (const check of result.checks) {
    const status = check.passed ? 'PASS' : 'FAIL'
    lines.push(`[${status}] ${check.label}: ${check.formattedActual} (budget <= ${check.formattedBudget})`)
  }
  lines.push('')
  lines.push(
    result.passed
      ? 'RESULT: PASS (exit 0) — all chunks and test-docs within budget.'
      : 'RESULT: FAIL (exit 1) — one or more size budgets exceeded.',
  )
  return lines.join('\n')
}

const isDirect =
  process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href

if (isDirect) {
  runBudgetCheck()
    .then((result) => {
      console.log(formatBudgetReport(result))
      process.exit(result.exitCode)
    })
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
