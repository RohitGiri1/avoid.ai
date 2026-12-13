export type InvestorMetaphor = 'bull' | 'none'

export interface InvestorConfig {
  name: string
  metaphor: InvestorMetaphor
}

export interface ContactConfig {
  email: string
  linkedin: string
}

export interface JourneyEntry {
  period: string
  title: string
  org: string
  note?: string
}

export interface FounderConfig {
  name: string
  title: string
  photo?: string
  photoAlt: string
  oneLiner: string
  education: JourneyEntry[]
  experience: JourneyEntry[]
  story: string
}

export interface CofounderSlotConfig {
  label: string
  subtitle: string
  tag: string
  lookingFor: string[]
}

export interface UseOfFundsItem {
  id: string
  label: string
  percent: number
  note?: string
}

export interface AskConfig {
  amountInr?: number
  useOfFunds: UseOfFundsItem[]
  runwayMonths?: number
  founderCommitment?: string
  instrumentNote?: string
}

export interface SeoConfig {
  siteUrl: string
  title: string
  description: string
  indexable: boolean
}

export interface SiteConfig {
  productName: string
  companyName: string
  tagline: string
  positioning: string
  stageBadge: string
  footerNote: string
  investor: InvestorConfig
  contact: ContactConfig
  founder: FounderConfig
  cofounderSlot: CofounderSlotConfig
  ask: AskConfig
  seo: SeoConfig
}

export const site: SiteConfig = {
  productName: 'Avoid',
  companyName: 'avoid.ai',
  tagline: 'Avoid before it happens.',
  positioning: 'An AI underwriting layer for Indian NBFCs — reinventing one existing step with AI.',
  stageBadge: 'Concept stage',
  footerNote: 'Concept-stage demo. Sample data only. Figures are cited with sources.',
  investor: {
    name: 'AJVC',
    metaphor: 'bull',
  },
  contact: {
    email: 'TODO',
    linkedin: 'TODO',
  },
  founder: {
    name: 'TODO',
    title: 'TODO',
    photo: 'TODO',
    photoAlt: 'Founder portrait',
    oneLiner: 'TODO',
    education: [{ period: 'TODO', title: 'TODO', org: 'TODO' }],
    experience: [{ period: 'TODO', title: 'TODO', org: 'TODO' }],
    story: 'TODO',
  },
  cofounderSlot: {
    label: '?',
    subtitle: 'Most probably a Chief Risk or Chief Compliance Officer at an NBFC.',
    tag: 'Open role',
    lookingFor: [
      'Has run credit or compliance at an NBFC',
      'Knows what a regulatory inspection asks for',
      'Wants to rebuild underwriting',
    ],
  },
  /*
   * Example filled ask configuration (replace undefined / [] below when ready to publish terms):
   * ask: {
   *   amountInr: 5_000_000,
   *   runwayMonths: 18,
   *   founderCommitment: 'INR 5 lakh',
   *   instrumentNote: 'SAFE / iSAFE note (example instrument)',
   *   useOfFunds: [
   *     { id: 'eng', label: 'Product & engineering', percent: 40, note: 'Core parser, verification rules, and audit trail' },
   *     { id: 'pilots', label: 'NBFC pilots & security', percent: 25, note: 'Shadow pilots and VAPT readiness' },
   *     { id: 'compute', label: 'India-hosted compute & data', percent: 20, note: 'In-India hosting and labelled benchmark packs' },
   *     { id: 'ops', label: 'Runway buffer & compliance', percent: 15, note: 'Legal, accounting, and working reserve' },
   *   ],
   * },
   */
  ask: {
    amountInr: undefined,
    useOfFunds: [],
  },
  seo: {
    siteUrl: 'TODO',
    title: 'avoid: Avoid before it happens.',
    description:
      'A concept-stage AI underwriting layer for Indian NBFCs. Try the interactive demo.',
    indexable: false,
  },
}
