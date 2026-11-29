import { demoCopy } from '@/data/demo'
import type { ScenarioDef } from '@/demo/types'
import { DemoShell } from '@/demo/ui/DemoShell'

const idleUnderwritingScenario: ScenarioDef<null, Record<string, never>> = {
  id: 'underwriting',
  title: 'Underwriting Demo',
  banner: demoCopy.bannerBase,
  accepts: () => null,
  initialState: () => ({}),
  steps: [],
}

export default function DemoUnderwriting() {
  return <DemoShell scenarioId="underwriting" scenarioDef={idleUnderwritingScenario} />
}
