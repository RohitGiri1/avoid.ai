import { site, type SiteConfig } from '@/data/site'

export interface RouteMeta {
  title: string
  label: string
  announcement: string
}

/** Produces per-route document title, readable route label, and screen-reader announcement text. */
export function getRouteMeta(pathname: string, siteConfig: SiteConfig = site): RouteMeta {
  let title: string
  let label: string

  switch (pathname) {
    case '/':
      title = siteConfig.seo.title
      label = `${siteConfig.productName} story`
      break
    case '/demo/underwriting':
      title = `Underwriting Demo | ${siteConfig.productName}`
      label = 'Underwriting Demo'
      break
    case '/demo/compliance':
      title = `Compliance Demo | ${siteConfig.productName}`
      label = 'Compliance Demo'
      break
    case '/team':
      title = `Team | ${siteConfig.productName}`
      label = 'Team'
      break
    default:
      title = `Page not found | ${siteConfig.productName}`
      label = 'Page not found'
      break
  }

  return {
    title,
    label,
    announcement: `Navigated to ${label}`,
  }
}
