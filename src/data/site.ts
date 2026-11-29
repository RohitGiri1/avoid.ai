export interface InvestorConfig {
  name: string
  metaphor: string
}

export interface ContactConfig {
  email: string
  linkedin: string
}

export interface FounderConfig {
  name: string
  title: string
  photo: string
  education: string[]
  experience: string[]
  story: string
}

export interface CofounderSlotConfig {
  label: string
  subtitle: string
}

export interface UseOfFundsItem {
  label: string
  share: string
  detail: string
}

export interface AskConfig {
  amount: string
  useOfFunds: UseOfFundsItem[]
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
    education: ['TODO'],
    experience: ['TODO'],
    story: 'TODO',
  },
  cofounderSlot: {
    label: '?',
    subtitle: 'Most probably a Chief Risk or Chief Compliance Officer at an NBFC',
  },
  ask: {
    amount: 'TODO',
    useOfFunds: [],
  },
}
