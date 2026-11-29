import type {
  DemoManifest,
  DocKind,
  ExtractionRecordRef,
  FileRole,
  Pack,
  PackFileEntry,
  ScenarioId,
} from '@/demo/types'

const VALID_SCENARIOS = new Set<ScenarioId>(['underwriting', 'compliance'])
const VALID_ROLES = new Set<FileRole>(['original', 'amendment'])
const VALID_DOC_KINDS = new Set<DocKind>([
  'bank-statement',
  'application-form',
  'salary-slip',
  'bureau-summary',
  'itr-summary',
  'gst-summary',
  'circular',
  'policy',
  'memo',
  'other',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isPackFileEntry(value: unknown): value is PackFileEntry {
  if (!isRecord(value)) return false
  if (
    value.role !== undefined &&
    (typeof value.role !== 'string' || !VALID_ROLES.has(value.role as FileRole))
  ) {
    return false
  }
  return (
    isNonEmptyString(value.name) &&
    typeof value.kind === 'string' &&
    VALID_DOC_KINDS.has(value.kind as DocKind) &&
    isNonEmptyString(value.path) &&
    typeof value.sha256 === 'string' &&
    /^[0-9a-f]{64}$/i.test(value.sha256) &&
    typeof value.bytes === 'number' &&
    Number.isFinite(value.bytes) &&
    value.bytes >= 0
  )
}

function isExtractionRecordRef(value: unknown): value is ExtractionRecordRef {
  if (!isRecord(value)) return false
  return (
    isNonEmptyString(value.path) &&
    typeof value.sha256 === 'string' &&
    /^[0-9a-f]{64}$/i.test(value.sha256) &&
    typeof value.bytes === 'number' &&
    Number.isFinite(value.bytes) &&
    value.bytes >= 0
  )
}

function isPack(value: unknown): value is Pack {
  if (!isRecord(value)) return false
  if (
    !isNonEmptyString(value.id) ||
    typeof value.scenario !== 'string' ||
    !VALID_SCENARIOS.has(value.scenario as ScenarioId) ||
    !isNonEmptyString(value.title) ||
    !isNonEmptyString(value.persona) ||
    !isNonEmptyString(value.summary) ||
    !isNonEmptyString(value.tests) ||
    !Array.isArray(value.files)
  ) {
    return false
  }
  if (value.extractionRecord !== undefined && !isExtractionRecordRef(value.extractionRecord)) {
    return false
  }
  return value.files.every(isPackFileEntry)
}

export function isValidManifest(value: unknown): value is DemoManifest {
  if (!isRecord(value)) return false
  if (value.version !== 1 || !Array.isArray(value.packs)) return false
  return value.packs.every(isPack)
}

export function parseManifest(raw: unknown): DemoManifest {
  if (!isValidManifest(raw)) {
    throw new Error('Demo manifest is malformed or uses an unsupported version.')
  }
  return raw
}

export async function loadManifest(
  url = '/test-docs/manifest.json',
  fetcher: typeof fetch = fetch,
): Promise<DemoManifest> {
  const response = await fetcher(url)
  if (!response.ok) {
    throw new Error(`Failed to load demo manifest (${response.status}).`)
  }
  const json: unknown = await response.json()
  return parseManifest(json)
}
