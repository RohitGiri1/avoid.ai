import type { ContactConfig, FounderConfig, InvestorConfig, JourneyEntry } from '@/data/site'

export interface JourneyNode {
  id: string
  category: 'education' | 'experience' | 'now'
  period: string
  title: string
  org: string
  note?: string
  isNow: boolean
}

export interface BuiltFounderJourney {
  education: readonly JourneyEntry[]
  experience: readonly JourneyEntry[]
  nodes: readonly JourneyNode[]
  showStory: boolean
}

export interface ResolvedContacts {
  emailHref: string | null
  linkedinHref: string | null
  hasEmail: boolean
  hasLinkedin: boolean
  hasAnyContact: boolean
}

/**
 * Returns true if a site metadata string is empty or a placeholder "TODO".
 */
export function isTodo(value: unknown): boolean {
  if (value == null) return true
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  return trimmed.length === 0 || trimmed.toUpperCase() === 'TODO'
}

export function isValidJourneyEntry(entry: JourneyEntry): boolean {
  return !isTodo(entry.period) && !isTodo(entry.title) && !isTodo(entry.org)
}

export function getFounderInitials(name?: string | null, fallback = 'A'): string {
  if (isTodo(name)) return fallback
  const parts = name!.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}

export function isValidSameOriginPhoto(photo?: string | null): photo is string {
  if (isTodo(photo)) return false
  const trimmed = photo!.trim()
  return trimmed.startsWith('/team/')
}

export function buildFounderJourney(
  founder: FounderConfig,
  nowText: string,
  nowPeriod = 'Now',
): BuiltFounderJourney {
  const education = founder.education.filter(isValidJourneyEntry)
  const experience = founder.experience.filter(isValidJourneyEntry)

  const nodes: JourneyNode[] = [
    ...education.map((item, idx) => ({
      id: `edu-${idx}`,
      category: 'education' as const,
      period: item.period,
      title: item.title,
      org: item.org,
      note: item.note && !isTodo(item.note) ? item.note : undefined,
      isNow: false,
    })),
    ...experience.map((item, idx) => ({
      id: `exp-${idx}`,
      category: 'experience' as const,
      period: item.period,
      title: item.title,
      org: item.org,
      note: item.note && !isTodo(item.note) ? item.note : undefined,
      isNow: false,
    })),
    {
      id: 'now',
      category: 'now',
      period: nowPeriod,
      title: nowText,
      org: '',
      isNow: true,
    },
  ]

  return {
    education,
    experience,
    nodes,
    showStory: !isTodo(founder.story),
  }
}

export function resolveTeamContacts(contact: ContactConfig): ResolvedContacts {
  const emailValid = !isTodo(contact.email) && contact.email.includes('@')
  const emailHref = emailValid ? `mailto:${contact.email.trim()}` : null

  const rawLinkedin = isTodo(contact.linkedin) ? '' : contact.linkedin.trim()
  const linkedinHref =
    rawLinkedin.startsWith('https://') || rawLinkedin.startsWith('http://')
      ? rawLinkedin
      : rawLinkedin.startsWith('linkedin.com/') || rawLinkedin.startsWith('www.linkedin.com/')
        ? `https://${rawLinkedin}`
        : null

  return {
    emailHref,
    linkedinHref,
    hasEmail: emailHref !== null,
    hasLinkedin: linkedinHref !== null,
    hasAnyContact: emailHref !== null || linkedinHref !== null,
  }
}

export function shouldShowBullTugOfWar(investor: InvestorConfig): boolean {
  return investor.metaphor === 'bull' && !isTodo(investor.name)
}
