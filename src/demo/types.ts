export type ScenarioId = 'underwriting' | 'compliance'

export type DocKind =
  'bank-statement' | 'salary-slip' | 'bureau-summary' | 'circular' | 'policy' | 'memo' | 'other'

export interface PackFileEntry {
  name: string
  kind: DocKind
  path: string
  sha256: string
  bytes: number
}

export interface Pack {
  id: string
  scenario: ScenarioId
  title: string
  persona: string
  summary: string
  tests: string
  files: readonly PackFileEntry[]
}

export interface DemoManifest {
  version: 1
  packs: readonly Pack[]
}

export interface RecognizedFile {
  file: File
  pack: Pack
  entry: PackFileEntry
  sha256: string
  fallbackMatchedByName?: boolean
}

export interface RejectedFile {
  file: File
  reason: string
}

export interface RecognitionResult {
  recognized: RecognizedFile[]
  unrecognized: File[]
  rejected: RejectedFile[]
  usedFallback: boolean
}

export type StepKind = 'recorded' | 'live' | 'ai-concept' | 'human'
export type StepActor = 'code' | 'ai' | 'human' | 'none'
export type AuditTag = 'recorded' | 'live' | 'ai-concept'

export interface AuditEntry {
  atMs: number
  stepId: string
  actor: StepActor
  message: string
  tag?: AuditTag
}

export interface StepDef<I, S> {
  id: string
  label: string
  kind: StepKind
  actor: StepActor
  durationMs: number
  run(state: S, input: I): Promise<Partial<S>> | Partial<S>
  log(state: S): AuditEntry[]
}

export interface ScenarioDef<I, S> {
  id: string
  title: string
  banner: string
  accepts(recognized: RecognizedFile[]): I | null
  initialState(input: I): S
  steps: readonly StepDef<I, S>[]
}

export type EngineStatus =
  'idle' | 'ready' | 'running' | 'paused' | 'complete' | 'unrecognised' | 'error'

export type StepExecutionStatus = 'waiting' | 'active' | 'done' | 'error'
