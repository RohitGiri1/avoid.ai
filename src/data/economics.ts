import type { ClaimId } from '@/data/claims'
import type { SourceType } from '@/data/stats'

export interface ApiPricingSpec {
  inputUsdPerMTok: number
  outputUsdPerMTok: number
  promptLimitTokens: number
  batchDiscount: number
  kind: 'cited'
  sourceType: SourceType
  label: string
  url: string
  asOf: string
  note: string
}

export interface GpuPricingSpec {
  l4UsdPerHour: number
  l4UsdPerMonth: number
  excludesGst: boolean
  gstRate: number
  kind: 'cited'
  sourceType: SourceType
  label: string
  url: string
  note: string
}

export interface EconomicsAssumptions {
  fxInrPerUsd: number
  tokensPerFileIn: number
  tokensPerFileOut: number
  extrasInrPerMonth: number
  capacityFilesPerGpuPerMonth: number
  inputUsdPerMTok: number
  outputUsdPerMTok: number
  l4UsdPerMonth: number
}

export interface AssumptionFieldMeta {
  key: keyof EconomicsAssumptions
  label: string
  unit: string
  rationale: string
  statusNote: string
  min: number
  max: number
  step: number
  kind: 'estimate' | 'cited'
}

export const apiPricing: ApiPricingSpec = {
  inputUsdPerMTok: 0.1,
  outputUsdPerMTok: 0.5,
  promptLimitTokens: 100_000,
  batchDiscount: 0.5,
  kind: 'cited',
  sourceType: 'primary',
  label: 'Claude Haiku 5.5 (example API model)',
  url: 'https://platform.claude.com/docs/en/about-claude/pricing',
  asOf: '2026-10',
  note: 'Rates apply to prompts up to 100,000 tokens; our assumed prompt is far below that.',
} as const

export const gpuPricing: GpuPricingSpec = {
  l4UsdPerHour: 0.57,
  l4UsdPerMonth: 357.7,
  excludesGst: true,
  gstRate: 0.18,
  kind: 'cited',
  sourceType: 'primary',
  label: 'NVIDIA L4 on an India-hosted GPU cloud (example: E2E Networks)',
  url: 'https://www.e2enetworks.com/pricing',
  note: 'Prices exclude 18% GST. Data centres in Delhi NCR and Chennai.',
} as const

export const defaultAssumptions: EconomicsAssumptions = {
  fxInrPerUsd: 90,
  tokensPerFileIn: 8000,
  tokensPerFileOut: 500,
  extrasInrPerMonth: 4000,
  capacityFilesPerGpuPerMonth: 350_000,
  inputUsdPerMTok: apiPricing.inputUsdPerMTok,
  outputUsdPerMTok: apiPricing.outputUsdPerMTok,
  l4UsdPerMonth: gpuPricing.l4UsdPerMonth,
} as const

export const assumptionFields: readonly AssumptionFieldMeta[] = [
  {
    key: 'fxInrPerUsd',
    label: 'USD to INR exchange rate',
    unit: 'INR / USD',
    rationale: 'Working conversion assumption for USD-billed compute and API pricing.',
    statusNote: 'to be measured in the pilot',
    min: 60,
    max: 120,
    step: 1,
    kind: 'estimate',
  },
  {
    key: 'tokensPerFileIn',
    label: 'Input tokens per file',
    unit: 'tokens',
    rationale: 'Estimated prompt context per underwriting pack including bank lines and summary.',
    statusNote: 'to be measured in the pilot',
    min: 1000,
    max: 50000,
    step: 500,
    kind: 'estimate',
  },
  {
    key: 'tokensPerFileOut',
    label: 'Output tokens per file',
    unit: 'tokens',
    rationale: 'Estimated structured summary and explanation length returned per file.',
    statusNote: 'to be measured in the pilot',
    min: 100,
    max: 5000,
    step: 100,
    kind: 'estimate',
  },
  {
    key: 'extrasInrPerMonth',
    label: 'Infra extras (storage, logs, monitoring)',
    unit: 'INR / month',
    rationale: 'Baseline monthly overhead added alongside GPU compute.',
    statusNote: 'to be measured in the pilot',
    min: 0,
    max: 50000,
    step: 500,
    kind: 'estimate',
  },
  {
    key: 'capacityFilesPerGpuPerMonth',
    label: 'Monthly files per GPU capacity',
    unit: 'files / GPU',
    rationale:
      'Assumes about 50% utilisation of a theoretical ~700,000; not yet benchmarked on real documents.',
    statusNote: 'to be measured in the pilot',
    min: 50000,
    max: 1000000,
    step: 10000,
    kind: 'estimate',
  },
  {
    key: 'inputUsdPerMTok',
    label: 'API input rate',
    unit: 'USD / 1M tok',
    rationale: 'List input token rate from example model pricing.',
    statusNote: 'cited list rate (editable for sensitivity)',
    min: 0.01,
    max: 5,
    step: 0.05,
    kind: 'cited',
  },
  {
    key: 'outputUsdPerMTok',
    label: 'API output rate',
    unit: 'USD / 1M tok',
    rationale: 'List output token rate from example model pricing.',
    statusNote: 'cited list rate (editable for sensitivity)',
    min: 0.05,
    max: 15,
    step: 0.05,
    kind: 'cited',
  },
  {
    key: 'l4UsdPerMonth',
    label: 'NVIDIA L4 monthly rate',
    unit: 'USD / month',
    rationale: 'Monthly L4 GPU cloud instance rate before 18% GST.',
    statusNote: 'cited list rate (editable for sensitivity)',
    min: 100,
    max: 1500,
    step: 5,
    kind: 'cited',
  },
] as const

export interface IllustrativeScenario {
  customers: number
  filesPerCustomerPerMonth: number
  pricePerFileInr: number
}

export const illustrativeConfig = {
  kind: 'illustrative' as const,
  defaults: {
    customers: 3,
    filesPerCustomerPerMonth: 10000,
    pricePerFileInr: 20,
  } satisfies IllustrativeScenario,
  ranges: {
    customers: { min: 1, max: 20, step: 1 },
    filesPerCustomerPerMonth: { min: 1000, max: 100000, step: 1000 },
    pricePerFileInr: { min: 5, max: 60, step: 1 },
  },
  presets: [
    {
      id: 'pilot',
      label: 'Pilot',
      customers: 1,
      filesPerCustomerPerMonth: 1000,
    },
    {
      id: 'early',
      label: 'Early',
      customers: 3,
      filesPerCustomerPerMonth: 10000,
      pricePerFileInr: 20,
    },
    {
      id: 'scale',
      label: 'Scale',
      customers: 10,
      filesPerCustomerPerMonth: 35000,
    },
  ],
} as const

export const localisationClaimId: ClaimId = 'digital-lending-data-localisation'

export const CURVE_SAMPLE_VOLUMES: readonly number[] = [
  1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 75000, 100000, 150000, 200000,
  250000, 300000, 350000, 350001, 400000, 500000, 600000, 700000, 700001, 850000, 1000000,
] as const

export const TABLE_SAMPLE_VOLUMES: readonly number[] = [
  1000, 3000, 10000, 30000, 100000, 350000, 350001, 700000, 1000000,
] as const
