import type { ClaimId } from '@/data/claims'
import type { StatId } from '@/data/stats'

export type WedgeLayerId = 'base' | 'middle' | 'upper'
export type WedgeRole = 'beachhead' | 'later' | 'maybe-in-house'

export interface WedgeLayerItem {
  id: WedgeLayerId
  label: string
  entitiesStatId: StatId
  assetsStatId: StatId
  fraudDirections: {
    applies: string
    ewsRequired: boolean
  }
  role: WedgeRole
  roleLabel: string
  roleNote: string
  claimIds: readonly ClaimId[]
}

export const wedgeLayers: readonly WedgeLayerItem[] = [
  {
    id: 'base',
    label: 'Base Layer',
    entitiesStatId: 'nbfc-base-layer-entities',
    assetsStatId: 'nbfc-base-layer-assets',
    fraudDirections: {
      applies: 'Apply to Base Layer NBFCs with assets of INR 500 crore and above',
      ewsRequired: false,
    },
    role: 'later',
    roleLabel: 'Later',
    roleNote: 'A long tail of small lenders. Wider reach later, with a lighter product.',
    claimIds: ['fraud-directions-2026'],
  },
  {
    id: 'middle',
    label: 'Middle Layer',
    entitiesStatId: 'nbfc-middle-layer-entities',
    assetsStatId: 'nbfc-middle-layer-assets',
    fraudDirections: {
      applies: 'Apply in full',
      ewsRequired: true,
    },
    role: 'beachhead',
    roleLabel: 'Beachhead (hypothesis)',
    roleNote:
      'Hypothesis: large enough to feel the pain, regulation pushes early-warning, and mid-size teams buy rather than build.',
    claimIds: ['fraud-directions-2026'],
  },
  {
    id: 'upper',
    label: 'Upper Layer',
    entitiesStatId: 'nbfc-upper-layer-entities',
    assetsStatId: 'nbfc-upper-layer-assets',
    fraudDirections: {
      applies: 'Apply in full',
      ewsRequired: true,
    },
    role: 'maybe-in-house',
    roleLabel: 'May build in-house',
    roleNote:
      'Hypothesis: few, very large lenders that may build in-house; reach them as references later.',
    claimIds: ['fraud-directions-2026'],
  },
] as const

export const WEDGE_GOVT_NOTE_STAT_ID: StatId = 'nbfc-middle-layer-assets'
