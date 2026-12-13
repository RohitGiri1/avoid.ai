import type { SeoConfig, SiteConfig } from '../data/site.ts'

export interface SeoTagDescriptor {
  tag: 'meta' | 'link'
  attrs: Record<string, string>
}

export const THEME_COLOR_PAPER = '#f7f5f0'
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Returns true when a siteUrl is an HTTP(S) URL rather than empty or a TODO placeholder. */
export function isValidSiteUrl(raw: string | undefined): boolean {
  if (!raw) return false
  const trimmed = raw.trim()
  if (!trimmed || trimmed.toUpperCase() === 'TODO') return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

/** Normalizes siteUrl without a trailing slash on root paths. */
export function normalizeSiteUrl(raw: string | undefined): string | null {
  if (!isValidSiteUrl(raw)) return null
  const parsed = new URL(raw!.trim())
  const pathname = parsed.pathname.replace(/\/+$/, '')
  return `${parsed.origin}${pathname}`
}

/** Generates head metadata and icon tag descriptors from SiteConfig as the single source of truth. */
export function buildHeadTags(siteConfig: SiteConfig): SeoTagDescriptor[] {
  const { seo } = siteConfig
  const baseUrl = normalizeSiteUrl(seo.siteUrl)
  const canonicalUrl = baseUrl ? `${baseUrl}/` : null
  const ogImageUrl = baseUrl ? `${baseUrl}/og.png` : '/og.png'
  const ogImageAlt = `${siteConfig.productName} — ${siteConfig.tagline} Concept-stage underwriting AI for NBFCs.`

  const tags: SeoTagDescriptor[] = [
    { tag: 'meta', attrs: { name: 'theme-color', content: THEME_COLOR_PAPER } },
    { tag: 'meta', attrs: { name: 'color-scheme', content: 'light' } },
    { tag: 'meta', attrs: { name: 'description', content: seo.description } },
  ]

  if (!seo.indexable) {
    tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } })
  }

  if (canonicalUrl) {
    tags.push({ tag: 'link', attrs: { rel: 'canonical', href: canonicalUrl } })
  }

  tags.push(
    { tag: 'meta', attrs: { property: 'og:title', content: seo.title } },
    { tag: 'meta', attrs: { property: 'og:description', content: seo.description } },
    { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
  )

  if (canonicalUrl) {
    tags.push({ tag: 'meta', attrs: { property: 'og:url', content: canonicalUrl } })
  }

  tags.push(
    { tag: 'meta', attrs: { property: 'og:image', content: ogImageUrl } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: String(OG_IMAGE_WIDTH) } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: String(OG_IMAGE_HEIGHT) } },
    { tag: 'meta', attrs: { property: 'og:image:alt', content: ogImageAlt } },
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
    { tag: 'meta', attrs: { name: 'twitter:title', content: seo.title } },
    { tag: 'meta', attrs: { name: 'twitter:description', content: seo.description } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: ogImageUrl } },
    { tag: 'meta', attrs: { name: 'twitter:image:alt', content: ogImageAlt } },
    { tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' } },
    {
      tag: 'link',
      attrs: { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
    },
    {
      tag: 'link',
      attrs: { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
    },
    { tag: 'link', attrs: { rel: 'manifest', href: '/site.webmanifest' } },
  )

  return tags
}

/** Builds <noscript> fallback HTML containing the JS requirement message, tagline, and optional email. */
export function buildNoscriptHtml(siteConfig: SiteConfig): string {
  const email = siteConfig.contact.email.trim()
  const hasEmail = email.length > 0 && email.toUpperCase() !== 'TODO'

  const emailLine = hasEmail
    ? `<p>Contact: <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>`
    : ''

  return [
    '<noscript>',
    '  <div class="mx-auto max-w-xl px-6 py-16 font-sans text-ink">',
    `    <p><strong>${escapeHtml(siteConfig.productName)}</strong> — ${escapeHtml(siteConfig.tagline)}</p>`,
    '    <p>JavaScript is required to run the interactive underwriting and compliance demos on this site.</p>',
    emailLine ? `    ${emailLine}` : '',
    '  </div>',
    '</noscript>',
  ]
    .filter(Boolean)
    .join('\n')
}

function serializeTag(tag: SeoTagDescriptor): string {
  const attrs = Object.entries(tag.attrs)
    .map(([key, value]) => `${key}="${escapeHtml(value)}"`)
    .join(' ')
  return `    <${tag.tag} ${attrs} />`
}

/** Injects <title>, metadata/icon tags, and <noscript> content into index.html deterministically. */
export function transformIndexHtmlWithSeo(html: string, siteConfig: SiteConfig): string {
  const safeTitle = escapeHtml(siteConfig.seo.title)
  const withTitle = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)

  const serializedTags = buildHeadTags(siteConfig).map(serializeTag).join('\n')
  const withHead = withTitle.replace('</head>', `${serializedTags}\n  </head>`)

  const noscriptBlock = buildNoscriptHtml(siteConfig)
  return withHead.replace('<body>', `<body>\n    ${noscriptBlock}`)
}

/** Generates robots.txt directives derived from seo.indexable. */
export function buildRobotsTxt(seo: SeoConfig): string {
  return seo.indexable ? 'User-agent: *\nAllow: /\n' : 'User-agent: *\nDisallow: /\n'
}
