import { demoCopy } from '@/data/demo'
import type { ScenarioDef } from '@/demo/types'
import { DemoShell } from '@/demo/ui/DemoShell'

const idleComplianceScenario: ScenarioDef<null, Record<string, never>> = {
  id: 'compliance',
  title: 'Compliance Demo',
  banner: demoCopy.bannerBase,
  accepts: () => null,
  initialState: () => ({}),
  steps: [],
}

export default function DemoCompliance() {
  return <DemoShell scenarioId="compliance" scenarioDef={idleComplianceScenario} />
}
