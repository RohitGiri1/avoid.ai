import { computeSha256, shortHash } from '@/demo/recognition'
import type { DemoManifest, PackFileEntry, RecognizedFile, ScenarioDef } from '@/demo/types'

export interface SelfTestInput {
  files: RecognizedFile[]
  statedBalance: number
}

export interface SelfTestState {
  fileHashes: string[]
  extractedExpectedBalance: number
  statedBalance: number
  delta: number
  conceptSummary: string
  analystNote: string
}

const FIXTURE_STATEMENT_BYTES = new TextEncoder().encode(
  'date,narration,debit,credit,balance\n14-Mar,RTGS Supplier,88000,0,188500\n18-Mar,NEFT Batch B,0,41500,240000\n',
)

const FIXTURE_SLIP_BYTES = new TextEncoder().encode(
  'Employee: R. Fixture\nMonth: March\nNet Credit: 41500\n',
)

export const FIXTURE_FILE_BYTES: Record<string, Uint8Array> = {
  '/fixture/sample-statement.csv': FIXTURE_STATEMENT_BYTES,
  '/fixture/salary-slip.txt': FIXTURE_SLIP_BYTES,
}

export async function buildSelfTestManifest(): Promise<DemoManifest> {
  const stmtHash =
    (await computeSha256(FIXTURE_STATEMENT_BYTES)) ??
    '1111111111111111111111111111111111111111111111111111111111111111'
  const slipHash =
    (await computeSha256(FIXTURE_SLIP_BYTES)) ??
    '2222222222222222222222222222222222222222222222222222222222222222'

  return {
    version: 1,
    packs: [
      {
        id: 'selftest-pack-1',
        scenario: 'underwriting',
        title: 'Fixture Underwriting Pack',
        persona: 'R. Fixture (Fictional)',
        summary: 'In-memory toy pack exercising all 5 pipeline step kinds and SHA-256 matching.',
        tests: 'Recognition, pause/resume, speed scaling, rerunLive, and ZIP export',
        files: [
          {
            name: 'sample-statement.csv',
            kind: 'bank-statement',
            path: '/fixture/sample-statement.csv',
            sha256: stmtHash,
            bytes: FIXTURE_STATEMENT_BYTES.byteLength,
          },
          {
            name: 'salary-slip.txt',
            kind: 'salary-slip',
            path: '/fixture/salary-slip.txt',
            sha256: slipHash,
            bytes: FIXTURE_SLIP_BYTES.byteLength,
          },
        ],
      },
    ],
  }
}

export async function resolveFixtureBytes(entry: PackFileEntry): Promise<Uint8Array> {
  const data = FIXTURE_FILE_BYTES[entry.path]
  if (!data) {
    throw new Error(`Missing in-memory fixture bytes for ${entry.path}`)
  }
  return data
}

export const selfTestScenario: ScenarioDef<SelfTestInput, SelfTestState> = {
  id: 'underwriting',
  title: 'Self-Test Harness (Dev Only)',
  banner: 'Dev-only self-test fixture. All files and hashes live in memory.',
  accepts: (recognized) => {
    if (recognized.length === 0) return null
    return {
      files: recognized,
      statedBalance: 240000,
    }
  },
  initialState: (input) => ({
    fileHashes: input.files.map((item) => `${item.entry.name} (${shortHash(item.sha256)})`),
    extractedExpectedBalance: 230000,
    statedBalance: input.statedBalance,
    delta: 0,
    conceptSummary: '',
    analystNote: '',
  }),
  steps: [
    {
      id: 'ingest',
      label: 'Ingest files',
      kind: 'recorded',
      actor: 'none',
      durationMs: 350,
      run: () => ({}),
      log: (s) => [
        {
          atMs: 0,
          stepId: 'ingest',
          actor: 'none',
          tag: 'recorded',
          message: `Matched local documents: ${s.fileHashes.join(', ')}`,
        },
      ],
    },
    {
      id: 'extract-recorded',
      label: 'Pre-recorded extraction',
      kind: 'recorded',
      actor: 'code',
      durationMs: 450,
      run: () => ({
        extractedExpectedBalance: 230000,
      }),
      log: (s) => [
        {
          atMs: 0,
          stepId: 'extract-recorded',
          actor: 'code',
          tag: 'recorded',
          message: `Loaded pre-recorded extracted expected balance ₹${s.extractedExpectedBalance.toLocaleString('en-IN')}.`,
        },
      ],
    },
    {
      id: 'verify-live',
      label: 'Verify running balance',
      kind: 'live',
      actor: 'code',
      durationMs: 500,
      run: (s, input) => ({
        statedBalance: input.statedBalance,
        delta: input.statedBalance - s.extractedExpectedBalance,
      }),
      log: (s) => [
        {
          atMs: 0,
          stepId: 'verify-live',
          actor: 'code',
          tag: 'live',
          message:
            s.delta === 0
              ? `Live check passed: balance matches ₹${s.extractedExpectedBalance.toLocaleString('en-IN')}.`
              : `Live check flagged delta of ₹${s.delta.toLocaleString('en-IN')} (stated ₹${s.statedBalance.toLocaleString('en-IN')} vs expected ₹${s.extractedExpectedBalance.toLocaleString('en-IN')}).`,
        },
      ],
    },
    {
      id: 'concept-note',
      label: 'Cross-source synthesis',
      kind: 'ai-concept',
      actor: 'ai',
      durationMs: 450,
      run: (s) => ({
        conceptSummary:
          s.delta === 0
            ? 'Concept summary: no balance discrepancy observed.'
            : 'Concept summary: manual review recommended for balance mismatch.',
      }),
      log: (s) => [
        {
          atMs: 0,
          stepId: 'concept-note',
          actor: 'ai',
          tag: 'ai-concept',
          message: s.conceptSummary,
        },
      ],
    },
    {
      id: 'analyst-decision',
      label: 'Analyst sign-off',
      kind: 'human',
      actor: 'human',
      durationMs: 350,
      run: (s) => ({
        analystNote:
          s.delta === 0
            ? 'Ready for standard approval.'
            : 'Hold pending original bank verification.',
      }),
      log: (s) => [
        {
          atMs: 0,
          stepId: 'analyst-decision',
          actor: 'human',
          message: s.analystNote,
        },
      ],
    },
  ],
}
