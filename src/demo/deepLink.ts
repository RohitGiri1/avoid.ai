import type { DemoManifest, Pack, ScenarioId } from '@/demo/types'

/**
 * Resolves a valid pack from URL query string `?pack=<id>` for the given scenario.
 * Unknown, empty, or wrong-scenario ids return null silently so callers can ignore them.
 */
export function resolveDeepLinkedPack(
  search: string,
  manifest: DemoManifest,
  scenarioId: ScenarioId,
): Pack | null {
  if (!search) return null
  const params = new URLSearchParams(search)
  const rawPackId = params.get('pack')
  if (!rawPackId) return null
  const packId = rawPackId.trim()
  if (!packId) return null

  return manifest.packs.find((p) => p.id === packId && p.scenario === scenarioId) ?? null
}
