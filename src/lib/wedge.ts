import { getStat, parseStatNumber } from '@/data/stats'
import type { WedgeLayerId, WedgeLayerItem } from '@/data/wedge'

export type WedgeViewMode = 'entities' | 'assets'

export interface ComputedBubble {
  id: WedgeLayerId
  label: string
  share: number
  proportionalRadius: number
  drawnRadius: number
  clampedToMin: boolean
}

export function getLayerShare(layer: WedgeLayerItem, view: WedgeViewMode): number {
  const statId = view === 'entities' ? layer.entitiesStatId : layer.assetsStatId
  return parseStatNumber(getStat(statId))
}

/**
 * Computes circle radii where area is proportional to share (r ∝ sqrt(share)),
 * enforcing a visible minimum radius so ultra-small layers remain clickable/visible.
 */
export function computeBubbleRadii(
  layers: readonly WedgeLayerItem[],
  view: WedgeViewMode,
  maxRadiusPx = 68,
  minRadiusPx = 10,
): ComputedBubble[] {
  const shares = layers.map((layer) => ({
    layer,
    share: getLayerShare(layer, view),
  }))

  const maxShare = Math.max(...shares.map((s) => s.share), 0.0001)

  return shares.map(({ layer, share }) => {
    const proportionalRadius = Math.sqrt(Math.max(0, share) / maxShare) * maxRadiusPx
    const clampedToMin = proportionalRadius < minRadiusPx
    const drawnRadius = Math.max(minRadiusPx, proportionalRadius)

    return {
      id: layer.id,
      label: layer.label,
      share,
      proportionalRadius,
      drawnRadius,
      clampedToMin,
    }
  })
}

/**
 * Returns the dominant layer caption by argmax share without hard-coding layer outcomes.
 */
export function deriveDominantLayerCaption(
  layers: readonly WedgeLayerItem[],
  view: WedgeViewMode,
): string {
  let dominant = layers[0]
  let bestShare = -1

  for (const layer of layers) {
    const share = getLayerShare(layer, view)
    if (share > bestShare) {
      bestShare = share
      dominant = layer
    }
  }

  if (!dominant) return ''

  if (view === 'entities') {
    return `Most NBFCs are ${dominant.label}.`
  }
  return `Most assets sit in the ${dominant.label}.`
}

/**
 * Generates the reading line summarizing Fraud Directions coverage across layers.
 */
export function buildWedgeReadingLine(layers: readonly WedgeLayerItem[]): string {
  const fullLayers = layers.filter((l) => l.fraudDirections.applies === 'Apply in full')
  const conditionalLayers = layers.filter((l) => l.fraudDirections.applies !== 'Apply in full')

  const shortName = (label: string) => label.replace(/ Layer$/, '')

  if (fullLayers.length === 2 && conditionalLayers.length === 1) {
    const firstFull = shortName(fullLayers[0]?.label ?? '')
    const secondFull = shortName(fullLayers[1]?.label ?? '')
    const condName = shortName(conditionalLayers[0]?.label ?? '')
    return `Fraud directions apply to ${firstFull} and ${secondFull} Layer NBFCs and to larger ${condName} Layer NBFCs.`
  }

  return layers
    .map((l) => `${l.label}: ${l.fraudDirections.applies}`)
    .join('; ')
    .concat('.')
}
