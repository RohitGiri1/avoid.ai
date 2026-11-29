import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Pack } from '@/demo/types'
import { buildTeaserSnapshot } from '@/demo/underwriting/teaserBuilder'
import type { ExtractionRecord } from '@/demo/underwriting/types'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const PUBLIC_DIR = path.join(ROOT_DIR, 'public')
const MANIFEST_PATH = path.join(PUBLIC_DIR, 'test-docs', 'manifest.json')
const SNAPSHOT_OUT_PATH = path.join(ROOT_DIR, 'src', 'data', 'teaserSnapshot.json')

async function main() {
  const snapshots = await buildTeaserSnapshot({
    loadManifestJson: async () => JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8')),
    loadRecordJson: async (pack: Pack) => {
      const rel = pack.extractionRecord?.path.replace(/^\/+/, '') ?? ''
      const abs = path.join(PUBLIC_DIR, rel)
      return JSON.parse(await fs.readFile(abs, 'utf8')) as ExtractionRecord
    },
  })

  await fs.writeFile(SNAPSHOT_OUT_PATH, `${JSON.stringify(snapshots, null, 2)}\n`, 'utf8')
  console.log(`Generated src/data/teaserSnapshot.json (${snapshots.length} packs).`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
