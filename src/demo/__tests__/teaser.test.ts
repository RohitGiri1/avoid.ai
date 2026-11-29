import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { describe, expect, it } from 'vitest'
import teaserSnapshot from '@/data/teaserSnapshot.json'
import { resolveDeepLinkedPack } from '@/demo/deepLink'
import { parseManifest } from '@/demo/manifest'
import type { Pack } from '@/demo/types'
import { buildTeaserSnapshot } from '@/demo/underwriting/teaserBuilder'
import type { ExtractionRecord } from '@/demo/underwriting/types'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..')
const PUBLIC_DIR = path.join(ROOT_DIR, 'public')
const MANIFEST_PATH = path.join(PUBLIC_DIR, 'test-docs', 'manifest.json')
const SNAPSHOT_PATH = path.join(ROOT_DIR, 'src', 'data', 'teaserSnapshot.json')

const EXPECTED_PACK_KEYS = [
  'arithmeticPasses',
  'failingRow',
  'flags',
  'headline',
  'id',
  'ledgerExcerpt',
  'persona',
  'suggestedAction',
  'tests',
  'title',
]

describe('P8 teaser snapshot and deep linking', () => {
  it('matches live underwriting recomputation across all 5 sample packs', async () => {
    const recomputed = await buildTeaserSnapshot({
      loadManifestJson: async () => JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8')),
      loadRecordJson: async (pack: Pack) => {
        const rel = pack.extractionRecord?.path.replace(/^\/+/, '') ?? ''
        const abs = path.join(PUBLIC_DIR, rel)
        return JSON.parse(await fs.readFile(abs, 'utf8')) as ExtractionRecord
      },
    })

    expect(recomputed).toHaveLength(5)
    expect(teaserSnapshot).toEqual(recomputed)

    const editedPack = teaserSnapshot.find((p) => p.id === 'edited-statement')
    expect(editedPack).toBeDefined()
    expect(editedPack?.arithmeticPasses).toBe(false)
    expect(editedPack?.failingRow).toBe(31)
    expect(editedPack?.ledgerExcerpt.some((row) => row.rowNumber === 31)).toBe(true)
  })

  it('keeps strict minimal fields per pack and stays well under 6 kB gzipped', async () => {
    for (const pack of teaserSnapshot) {
      expect(Object.keys(pack).sort()).toEqual(EXPECTED_PACK_KEYS)
      expect(pack.ledgerExcerpt).toHaveLength(6)
    }

    const rawBytes = await fs.readFile(SNAPSHOT_PATH)
    const gzipped = zlib.gzipSync(rawBytes)
    expect(gzipped.byteLength).toBeLessThan(6 * 1024)
  })

  it('resolves valid underwriting ?pack query params and ignores invalid or mismatched ones', async () => {
    const manifest = parseManifest(JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8')))

    const clean = resolveDeepLinkedPack('?pack=clean-salaried', manifest, 'underwriting')
    expect(clean?.id).toBe('clean-salaried')

    const edited = resolveDeepLinkedPack('?foo=1&pack=edited-statement', manifest, 'underwriting')
    expect(edited?.id).toBe('edited-statement')

    expect(resolveDeepLinkedPack('?pack=does-not-exist', manifest, 'underwriting')).toBeNull()
    expect(resolveDeepLinkedPack('?pack=', manifest, 'underwriting')).toBeNull()
    expect(resolveDeepLinkedPack('', manifest, 'underwriting')).toBeNull()

    const compliancePack = manifest.packs.find((p) => p.scenario === 'compliance')
    expect(compliancePack).toBeDefined()
    if (compliancePack) {
      expect(
        resolveDeepLinkedPack(`?pack=${compliancePack.id}`, manifest, 'underwriting'),
      ).toBeNull()
      expect(resolveDeepLinkedPack(`?pack=${compliancePack.id}`, manifest, 'compliance')?.id).toBe(
        compliancePack.id,
      )
    }
  })
})
