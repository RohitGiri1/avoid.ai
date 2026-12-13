import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { site } from '../src/data/site.ts'
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, THEME_COLOR_PAPER } from '../src/lib/seo.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PUBLIC_DIR = path.join(ROOT, 'public')

const COLOR_PAPER = THEME_COLOR_PAPER
const COLOR_INK = '#0E0E10'
const COLOR_MUTED = '#6B6A66'
const COLOR_LINE = '#E4E0D8'
const COLOR_RISK = '#FF4B3A'

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Light/dark adaptive SVG icon: paper square with subtle neutral outline so it reads
 * cleanly against both dark and light browser tab bars, centered coral dot.
 */
export function buildFaviconSvg() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="avoid.ai">',
    `  <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7.25" fill="${COLOR_PAPER}" stroke="${COLOR_INK}" stroke-opacity="0.16" stroke-width="1.5" />`,
    `  <circle cx="16" cy="16" r="6" fill="${COLOR_RISK}" />`,
    '</svg>',
    '',
  ].join('\n')
}

/**
 * Full-bleed iOS touch icon SVG (180x180 viewBox, opaque paper fill with coral mark).
 */
export function buildAppleTouchSvg() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180">',
    `  <rect width="180" height="180" fill="${COLOR_PAPER}" />`,
    `  <rect x="14" y="14" width="152" height="152" rx="34" fill="none" stroke="${COLOR_LINE}" stroke-width="2" />`,
    `  <circle cx="90" cy="90" r="32" fill="${COLOR_RISK}" />`,
    '</svg>',
    '',
  ].join('\n')
}

/**
 * 1200x630 deterministic SVG card for og.png:
 * paper background, "avoid" + coral dot wordmark, tagline, and concept-stage descriptor.
 * Strictly zero numeric claims, stats, or external logos.
 */
export function buildOgSvg(siteConfig = site) {
  const brandLower = siteConfig.productName.toLowerCase()
  const tagline = escapeXml(siteConfig.tagline)
  const subline = 'Concept-stage underwriting AI for NBFCs'
  const domainLabel = escapeXml(siteConfig.companyName)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">`,
    `  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="${COLOR_PAPER}" />`,
    // Subtle hairline editorial grid
    `  <line x1="96" y1="84" x2="1104" y2="84" stroke="${COLOR_LINE}" stroke-width="1.5" />`,
    `  <line x1="96" y1="546" x2="1104" y2="546" stroke="${COLOR_LINE}" stroke-width="1.5" />`,
    `  <line x1="96" y1="84" x2="96" y2="546" stroke="${COLOR_LINE}" stroke-width="1.5" />`,
    `  <line x1="1104" y1="84" x2="1104" y2="546" stroke="${COLOR_LINE}" stroke-width="1.5" />`,
    // Top eyebrow bar
    `  <text x="144" y="156" font-family="Noto Mono, DejaVu Sans Mono, monospace" font-size="18" font-weight="500" letter-spacing="3" fill="${COLOR_MUTED}">${escapeXml(domainLabel.toUpperCase())} · ${escapeXml(siteConfig.stageBadge.toUpperCase())}</text>`,
    // Centerpiece wordmark ("avoid" + coral dot)
    `  <text x="140" y="302" font-family="Noto Sans, Liberation Sans, DejaVu Sans, sans-serif" font-size="126" font-weight="700" letter-spacing="-4" fill="${COLOR_INK}">${escapeXml(brandLower)}</text>`,
    `  <circle cx="486" cy="289" r="14" fill="${COLOR_RISK}" />`,
    // Tagline & descriptor
    `  <text x="144" y="384" font-family="Noto Sans, Liberation Sans, DejaVu Sans, sans-serif" font-size="42" font-weight="600" letter-spacing="-1" fill="${COLOR_INK}">${tagline}</text>`,
    `  <text x="144" y="446" font-family="Noto Sans, Liberation Sans, DejaVu Sans, sans-serif" font-size="28" font-weight="400" fill="${COLOR_MUTED}">${escapeXml(subline)}</text>`,
    // Minimal timeline motif on right
    `  <line x1="760" y1="300" x2="1048" y2="300" stroke="${COLOR_LINE}" stroke-width="3" />`,
    `  <line x1="760" y1="300" x2="882" y2="300" stroke="${COLOR_INK}" stroke-width="3" />`,
    `  <circle cx="760" cy="300" r="6" fill="${COLOR_INK}" />`,
    `  <circle cx="882" cy="300" r="10" fill="${COLOR_RISK}" />`,
    `  <circle cx="1048" cy="300" r="6" fill="none" stroke="${COLOR_MUTED}" stroke-width="2" />`,
    '</svg>',
    '',
  ].join('\n')
}

export function buildWebManifest(siteConfig = site) {
  return `${JSON.stringify(
    {
      name: `${siteConfig.productName} — ${siteConfig.tagline}`,
      short_name: siteConfig.productName.toLowerCase(),
      description: siteConfig.seo.description,
      start_url: '/',
      display: 'standalone',
      theme_color: COLOR_PAPER,
      background_color: COLOR_PAPER,
      icons: [
        {
          src: '/favicon.svg',
          sizes: 'any',
          type: 'image/svg+xml',
        },
        {
          src: '/favicon-32x32.png',
          sizes: '32x32',
          type: 'image/png',
        },
        {
          src: '/apple-touch-icon.png',
          sizes: '180x180',
          type: 'image/png',
        },
      ],
    },
    null,
    2,
  )}\n`
}

export async function generateOgAssets(publicDir = PUBLIC_DIR, siteConfig = site) {
  await fs.mkdir(publicDir, { recursive: true })

  const faviconSvg = buildFaviconSvg()
  const ogSvg = buildOgSvg(siteConfig)
  const appleSvg = buildAppleTouchSvg()
  const manifestJson = buildWebManifest(siteConfig)

  const [ogPng, favicon32Png, apple180Png] = await Promise.all([
    sharp(Buffer.from(ogSvg))
      .resize(OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT)
      .png({ compressionLevel: 9, palette: false })
      .toBuffer(),
    sharp(Buffer.from(faviconSvg)).resize(32, 32).png({ compressionLevel: 9 }).toBuffer(),
    sharp(Buffer.from(appleSvg)).resize(180, 180).png({ compressionLevel: 9 }).toBuffer(),
  ])

  const outputs = [
    ['og.png', ogPng],
    ['favicon.svg', Buffer.from(faviconSvg, 'utf8')],
    ['favicon-32x32.png', favicon32Png],
    ['apple-touch-icon.png', apple180Png],
    ['site.webmanifest', Buffer.from(manifestJson, 'utf8')],
  ]

  const summary = {}
  for (const [fileName, data] of outputs) {
    const outPath = path.join(publicDir, fileName)
    await fs.writeFile(outPath, data)
    summary[fileName] = {
      bytes: data.length,
      sha256: crypto.createHash('sha256').update(data).digest('hex'),
    }
  }
  return summary
}

const isDirect =
  process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href

if (isDirect) {
  const result = await generateOgAssets()
  console.log('Generated OG & icon assets in public/:')
  for (const [name, info] of Object.entries(result)) {
    console.log(` - ${name}: ${info.bytes} bytes (sha256 ${info.sha256.slice(0, 16)}...)`)
  }
}
