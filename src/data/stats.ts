export type StatKind = 'cited' | 'estimate' | 'illustrative'

export interface StatEntry {
  id: string
  value: string
  unit: string
  label: string
  kind: StatKind
  source?: string
  url?: string
  asOf?: string
}

export interface TodoVerifyItem {
  id: string
  claim: string
  reason: string
}

export const stats: readonly StatEntry[] = [
  {
    id: 'nbfc-credit-2026',
    value: '> 55',
    unit: 'INR trillion',
    label: 'NBFC credit outstanding at end-March 2026',
    kind: 'cited',
    source: 'S&P Global Market Intelligence citing RBI, 15 Sep 2026',
    url: 'https://www.spglobal.com/market-intelligence/en/news-insights/articles/2026/9/higher-margins-wider-reach-drive-growth-of-shadow-banks-in-india-105797835',
    asOf: 'End-March 2026',
  },
  {
    id: 'nbfc-credit-2021',
    value: '27',
    unit: 'INR trillion',
    label: 'NBFC credit outstanding five years earlier (end-March 2021)',
    kind: 'cited',
    source: 'S&P Global Market Intelligence citing RBI, 15 Sep 2026',
    url: 'https://www.spglobal.com/market-intelligence/en/news-insights/articles/2026/9/higher-margins-wider-reach-drive-growth-of-shadow-banks-in-india-105797835',
    asOf: 'End-March 2021',
  },
  {
    id: 'nbfc-share-scb-credit-2025',
    value: '25.3',
    unit: '%',
    label: 'NBFC credit as a share of scheduled commercial bank credit',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-share-scb-credit-2024',
    value: '23.6',
    unit: '%',
    label: 'NBFC credit as a share of scheduled commercial bank credit (prior year)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2024',
  },
  {
    id: 'nbfc-upper-layer-entities',
    value: '0.2',
    unit: '%',
    label: 'Upper Layer share of NBFC entities (includes HFCs, CICs and standalone PDs)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-upper-layer-assets',
    value: '30.2',
    unit: '%',
    label: 'Upper Layer share of NBFC assets (includes HFCs, CICs and standalone PDs)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-middle-layer-entities',
    value: '7.0',
    unit: '%',
    label: 'Middle Layer share of NBFC entities (includes HFCs, CICs and standalone PDs)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-middle-layer-assets',
    value: '64.6',
    unit: '%',
    label: 'Middle Layer share of NBFC assets (includes government-owned NBFCs)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-base-layer-entities',
    value: '92.8',
    unit: '%',
    label: 'Base Layer share of NBFC entities (includes HFCs, CICs and standalone PDs)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-base-layer-assets',
    value: '5.2',
    unit: '%',
    label: 'Base Layer share of NBFC assets (includes HFCs, CICs and standalone PDs)',
    kind: 'cited',
    source: 'RBI, Report on Trend and Progress of Banking in India 2024-25',
    url: 'https://rbi.org.in/SCRIPTS/PublicationsView.aspx?id=23641',
    asOf: 'End-March 2025',
  },
  {
    id: 'nbfc-credit-growth-sep-2026',
    value: '15.4',
    unit: '% YoY',
    label: 'NBFC credit growth year-on-year in September 2026 (verify against RBI)',
    kind: 'cited',
    source: 'Asianet Newsable citing RBI data (secondary source — verify against RBI)',
    url: 'https://newsable.asianetnews.com/business/nbfc-credit-growth-accelerates-to-15-4-percent-in-september-2026-articleshow-abzs6b6',
    asOf: 'September 2026',
  },
] as const

export type StatId = (typeof stats)[number]['id']

export const statsById: Record<string, StatEntry> = Object.fromEntries(
  stats.map((entry) => [entry.id, entry]),
)

export function getStat(id: StatId): StatEntry {
  const entry = statsById[id]
  if (!entry) {
    throw new Error(`Unknown stat id: ${id}`)
  }
  return entry
}

export function formatStatSource(stat: StatEntry): string {
  const parts = [stat.kind.toUpperCase()]
  if (stat.source) parts.push(stat.source)
  if (stat.asOf) parts.push(`As of ${stat.asOf}`)
  return parts.join(' · ')
}

export const todoVerify: readonly TodoVerifyItem[] = [
  {
    id: 'manual-review-time',
    claim: 'Manual underwriting review time per loan file',
    reason: 'Requires primary NBFC operator interviews or verified industry study before citing.',
  },
  {
    id: 'doctored-docs-share',
    claim: 'Share of NBFC loan applications with doctored or tampered documents',
    reason: 'Requires verified fraud bureau or RBI-cited data before citing.',
  },
  {
    id: 'rbi-fraud-risk-directions',
    claim:
      'RBI Fraud Risk Management Directions for NBFCs (exact scope, timelines, and thresholds)',
    reason: 'Must verify directly against the official RBI Master Direction circular.',
  },
]
